import {
  applyEventFilters,
  buildShareUrl,
  matchesRegionFilter,
  parseDateString,
  regionAncestors,
  regionName,
  resolveLocalized,
  segmentTypeLabel,
  toDateString,
  type AtlasRegion,
} from '@atlas/shared';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { useNavigation } from '@react-navigation/native';
import { useEffect, useMemo, useState } from 'react';
import { ScrollView, Share, StyleSheet, Text, TextInput, View } from 'react-native';
import { AnimatedPressable } from '../common/AnimatedPressable';
import { useAtlasStore } from '../../stores/useAtlasStore';
import { colors, radii, spacing } from '../../theme';
import { useI18n } from '../../hooks/useI18n';
import type { RootStackParamList } from '../../navigation/types';
import { SITE_URL } from '../../config';

const FIRST_LEVEL = new Set<AtlasRegion['level']>(['province', 'municipality', 'overseas']);

interface RegionFilterProps {
  onNavigate?: () => void;
}

export function RegionFilter({ onNavigate }: RegionFilterProps) {
  const dataset = useAtlasStore((state) => state.dataset);
  const filters = useAtlasStore((state) => state.filters);
  const toggleRegion = useAtlasStore((state) => state.toggleRegion);
  const setRegions = useAtlasStore((state) => state.setRegions);
  const focusRegion = useAtlasStore((state) => state.focusRegion);
  const focusRoute = useAtlasStore((state) => state.focusRoute);
  // 筛选面板只显示日期，按 1 秒节拍刷新，播放时不必逐帧重渲染
  const currentTime = useAtlasStore(
    (state) => Math.floor(state.currentTime / 1000) * 1000,
  );
  const mapView = useAtlasStore((state) => state.mapView);
  const activeEntityIds = useAtlasStore((state) => state.activeEntityIds);
  const selectedEventId = useAtlasStore((state) => state.selectedEventId);
  const selectedRoute = useAtlasStore((state) => state.selectedRoute);
  const showRegionLabels = useAtlasStore((state) => state.showRegionLabels);
  const showAdminBoundaries = useAtlasStore((state) => state.showAdminBoundaries);
  const showTerritories = useAtlasStore((state) => state.showTerritories);
  const selectEvent = useAtlasStore((state) => state.selectEvent);
  const setCurrentTime = useAtlasStore((state) => state.setCurrentTime);
  const pause = useAtlasStore((state) => state.pause);
  const { locale, t } = useI18n();
  const navigation = useNavigation<NativeStackNavigationProp<RootStackParamList>>();
  const [query, setQuery] = useState('');
  const [expandedCounties, setExpandedCounties] = useState<Set<string>>(new Set());
  const [showEvents, setShowEvents] = useState(false);
  const [showAllEvents, setShowAllEvents] = useState(false);
  const [showRoutes, setShowRoutes] = useState(false);
  const [showAllRoutes, setShowAllRoutes] = useState(false);

  const selected = useMemo(() => new Set(filters.regionIds), [filters.regionIds]);

  const expandedFirst = useMemo(() => {
    if (!dataset) return new Set<string>();
    const result = new Set<string>();
    for (const id of selected) {
      const ancestors = regionAncestors(dataset.regionsById, id);
      const first = ancestors.find((region) => FIRST_LEVEL.has(region.level));
      if (first) result.add(first.id);
    }
    return result;
  }, [dataset, selected]);

  const firstLevel = useMemo(() => {
    if (!dataset) return [];
    return dataset.regions
      .filter((region) => FIRST_LEVEL.has(region.level))
      .sort((a, b) => regionName(a, locale).localeCompare(regionName(b, locale), locale));
  }, [dataset, locale]);

  const childrenByParent = useMemo(() => {
    const map = new Map<string, AtlasRegion[]>();
    if (!dataset) return map;
    for (const region of dataset.regions) {
      if (!region.parentId || FIRST_LEVEL.has(region.level)) continue;
      const list = map.get(region.parentId) ?? [];
      list.push(region);
      map.set(region.parentId, list);
    }
    for (const list of map.values()) {
      list.sort((a, b) => regionName(a, locale).localeCompare(regionName(b, locale), locale));
    }
    return map;
  }, [dataset, locale]);

  const eventCounts = useMemo(() => {
    const counts = new Map<string, number>();
    for (const event of dataset?.events ?? []) {
      for (const id of event.location.regionIds ?? []) {
        counts.set(id, (counts.get(id) ?? 0) + 1);
      }
    }
    return counts;
  }, [dataset]);

  const routeCounts = useMemo(() => {
    const counts = new Map<string, number>();
    for (const route of dataset?.routes ?? []) {
      for (const id of route.properties.regionIds ?? []) {
        counts.set(id, (counts.get(id) ?? 0) + 1);
      }
    }
    return counts;
  }, [dataset]);

  useEffect(() => {
    if (!dataset) return;
    setExpandedCounties((previous) => {
      const next = new Set(previous);
      let changed = false;
      for (const id of filters.regionIds) {
        const region = dataset.regionsById.get(id);
        if (!region) continue;
        if (region.level === 'county') {
          if (!next.has(region.id)) {
            next.add(region.id);
            changed = true;
          }
        } else if (region.level === 'place' && region.parentId) {
          const parent = dataset.regionsById.get(region.parentId);
          if (parent?.level === 'county' && !next.has(parent.id)) {
            next.add(parent.id);
            changed = true;
          }
        }
      }
      return changed ? next : previous;
    });
  }, [dataset, filters.regionIds]);

  if (!dataset || dataset.regions.length === 0) return null;

  const activeFirst = firstLevel.filter((region) => expandedFirst.has(region.id));
  const visibleFirst = firstLevel.filter(
    (region) =>
      (eventCounts.get(region.id) ?? 0) > 0 ||
      (routeCounts.get(region.id) ?? 0) > 0 ||
      selected.has(region.id) ||
      expandedFirst.has(region.id),
  );
  const queryText = query.trim().toLowerCase();
  const matchesQuery = (region: AtlasRegion) => {
    if (!queryText) return true;
    const haystack = [
      regionName(region, locale),
      region.modernName ? resolveLocalized(region.modernName, locale) : '',
      ...(region.aliases ?? []),
    ].join(' ');
    return haystack.toLowerCase().includes(queryText);
  };
  const countLabel = (region: AtlasRegion) => {
    const events = eventCounts.get(region.id) ?? 0;
    const routes = routeCounts.get(region.id) ?? 0;
    return routes > 0 ? `${events} / ${routes}` : String(events);
  };

  const regionEvents = applyEventFilters(dataset.events, filters).sort((a, b) =>
    a.date.localeCompare(b.date),
  );
  const visibleRegionEvents = showAllEvents ? regionEvents : regionEvents.slice(0, 12);
  const regionRoutes = filters.regionIds.length
    ? dataset.routes
        .filter((route) =>
          matchesRegionFilter(route.properties.regionIds, filters.regionIds),
        )
        .sort(
          (a, b) =>
            a.properties.startDate.localeCompare(b.properties.startDate) ||
            a.properties.entityId.localeCompare(b.properties.entityId) ||
            a.properties.order - b.properties.order,
        )
    : [];
  const visibleRegionRoutes = showAllRoutes ? regionRoutes : regionRoutes.slice(0, 12);
  const shortRange = (start: string, end: string) => {
    const sy = start.slice(2, 4);
    const ey = end.slice(2, 4);
    return sy === ey
      ? `${sy}-${start.slice(5)} → ${end.slice(5)}`
      : `${sy}-${start.slice(5)} → ${ey}-${end.slice(5)}`;
  };

  const groups = activeFirst.map((first) => {
    const direct = childrenByParent.get(first.id) ?? [];
    const counties = direct
      .filter((region) => region.level === 'county')
      .map((county) => {
        const places = childrenByParent.get(county.id) ?? [];
        const matching = places.filter(matchesQuery);
        const countyMatches = matchesQuery(county);
        return {
          county,
          places: countyMatches ? places : matching,
          visible: countyMatches || matching.length > 0,
        };
      })
      .filter((entry) => entry.visible);
    const directPlaces = direct.filter(
      (region) => region.level === 'place' && matchesQuery(region),
    );
    return { first, counties, directPlaces };
  });
  const hasRows = groups.some(
    (group) => group.counties.length > 0 || group.directPlaces.length > 0,
  );

  return (
    <View style={styles.root}>
      <View style={styles.header}>
        <Text style={styles.title}>{t('legend.regions')}</Text>
        {filters.regionIds.length > 0 ? (
          <View style={styles.headerActions}>
            <AnimatedPressable
              onPress={() => {
                const url = buildShareUrl(SITE_URL, dataset.manifest.id, {
                  regions: filters.regionIds,
                  entities: [...activeEntityIds],
                  categories: filters.categories,
                  from: filters.from,
                  to: filters.to,
                  time: toDateString(currentTime),
                  eventId: selectedEventId ?? undefined,
                  route: selectedRoute ?? undefined,
                  regionLabels: showRegionLabels,
                  adminBoundaries: showAdminBoundaries,
                  territories: showTerritories,
                  view: mapView ?? undefined,
                });
                void Share.share({ message: url, url });
              }}
              style={styles.clear}
            >
              <Text style={styles.clearText}>{t('legend.copyRegionLink')}</Text>
            </AnimatedPressable>
            <AnimatedPressable
              onPress={() => {
                const first = dataset.regionsById.get(filters.regionIds[0]!);
                const firstLabel = first ? regionName(first, locale) : '';
                const label =
                  filters.regionIds.length === 1
                    ? firstLabel
                    : `${firstLabel} +${filters.regionIds.length - 1}`;
                navigation.navigate('Search', {
                  atlasId: dataset.manifest.id,
                  regions: filters.regionIds,
                  regionLabel: label,
                });
                onNavigate?.();
              }}
              style={styles.clear}
            >
              <Text style={styles.clearText}>{t('legend.searchRegionButton')}</Text>
            </AnimatedPressable>
            <AnimatedPressable onPress={() => focusRegion(filters.regionIds[0]!)} style={styles.clear}>
              <Text style={styles.clearText}>{t('legend.focusRegion')}</Text>
            </AnimatedPressable>
            <AnimatedPressable onPress={() => setRegions([])} style={styles.clear}>
              <Text style={styles.clearText}>{t('legend.clearRegions')}</Text>
            </AnimatedPressable>
          </View>
        ) : null}
      </View>

      <View style={styles.chips}>
        {visibleFirst.map((region) => {
          const active = selected.has(region.id);
          const partial = !active && expandedFirst.has(region.id);
          const count = eventCounts.get(region.id) ?? 0;
          return (
            <AnimatedPressable
              key={region.id}
              onPress={() => toggleRegion(region.id)}
              style={[styles.chip, active && styles.chipActive, partial && styles.chipPartial]}
              accessibilityRole="button"
              accessibilityState={{ selected: active }}
            >
              <Text style={[styles.chipText, (active || partial) && styles.chipTextActive]}>
                {regionName(region, locale)} {count}
              </Text>
            </AnimatedPressable>
          );
        })}
      </View>

      {activeFirst.length > 0 ? (
        <View style={styles.children}>
          <TextInput
            value={query}
            onChangeText={setQuery}
            placeholder={t('legend.searchRegion')}
            placeholderTextColor={colors.inkSoft + '66'}
            style={styles.search}
          />
          <ScrollView style={styles.list} nestedScrollEnabled>
            {groups.map((group) => (
              <View key={group.first.id} style={styles.group}>
                <Text style={styles.groupTitle}>{regionName(group.first, locale)}</Text>
                {group.counties.map(({ county, places }) => {
                  const expanded = expandedCounties.has(county.id) || Boolean(queryText);
                  const active = selected.has(county.id);
                  return (
                    <View key={county.id}>
                      <View style={styles.countyRow}>
                        <AnimatedPressable
                          onPress={() =>
                            setExpandedCounties((previous) => {
                              const next = new Set(previous);
                              if (next.has(county.id)) next.delete(county.id);
                              else next.add(county.id);
                              return next;
                            })
                          }
                          accessibilityLabel={t(
                            expanded ? 'legend.collapseCounty' : 'legend.expandCounty',
                          )}
                          style={styles.chevron}
                        >
                          <Text style={styles.chevronText}>{expanded ? '▾' : '▸'}</Text>
                        </AnimatedPressable>
                        <AnimatedPressable
                          onPress={() => toggleRegion(county.id)}
                          style={[styles.row, styles.rowFlex, active && styles.rowActive]}
                          accessibilityRole="button"
                          accessibilityState={{ selected: active }}
                        >
                          <Text style={[styles.countyText, active && styles.rowTextActive]}>
                            {county.extensions?.pointSource === 'event-average' ? '≈' : '◎'}{' '}
                            {regionName(county, locale)}
                          </Text>
                          <Text style={styles.count}>{countLabel(county)}</Text>
                        </AnimatedPressable>
                      </View>
                      {expanded ? (
                        places.length > 0 ? (
                          places.map((place) => {
                            const placeActive = selected.has(place.id);
                            return (
                              <AnimatedPressable
                                key={place.id}
                                onPress={() => toggleRegion(place.id)}
                                style={[styles.placeRow, placeActive && styles.rowActive]}
                                accessibilityRole="button"
                                accessibilityState={{ selected: placeActive }}
                              >
                                <Text
                                  style={[styles.rowText, placeActive && styles.rowTextActive]}
                                  numberOfLines={1}
                                >
                                  · {regionName(place, locale)}
                                </Text>
                                {place.modernName ? (
                                  <Text style={styles.modern} numberOfLines={1}>
                                    {resolveLocalized(place.modernName, locale)}
                                  </Text>
                                ) : null}
                                <Text style={styles.count}>{countLabel(place)}</Text>
                              </AnimatedPressable>
                            );
                          })
                        ) : (
                          <Text style={styles.empty}>{t('legend.noRegionMatch')}</Text>
                        )
                      ) : null}
                    </View>
                  );
                })}
                {group.directPlaces.map((place) => {
                  const active = selected.has(place.id);
                  return (
                    <AnimatedPressable
                      key={place.id}
                      onPress={() => toggleRegion(place.id)}
                      style={[styles.placeRow, active && styles.rowActive]}
                      accessibilityRole="button"
                      accessibilityState={{ selected: active }}
                    >
                      <Text style={[styles.rowText, active && styles.rowTextActive]} numberOfLines={1}>
                        · {regionName(place, locale)}
                      </Text>
                      {place.modernName ? (
                        <Text style={styles.modern} numberOfLines={1}>
                          {resolveLocalized(place.modernName, locale)}
                        </Text>
                      ) : null}
                      <Text style={styles.count}>{countLabel(place)}</Text>
                    </AnimatedPressable>
                  );
                })}
              </View>
            ))}
            {!hasRows ? <Text style={styles.empty}>{t('legend.noRegionMatch')}</Text> : null}
          </ScrollView>
          <Text style={styles.hint}>{t('legend.regionHint')}</Text>

          <View style={styles.eventsBlock}>
            <AnimatedPressable
              onPress={() => setShowEvents((value) => !value)}
              style={styles.eventsToggle}
            >
              <Text style={styles.eventsTitle}>
                {t('legend.regionEvents')} · {regionEvents.length}
              </Text>
              <Text style={styles.eventsChevron}>{showEvents ? '▾' : '▸'}</Text>
            </AnimatedPressable>
            {showEvents ? (
              <View style={styles.eventsList}>
                {visibleRegionEvents.map((event) => {
                  const color =
                    dataset.entitiesById.get(event.entityIds[0] ?? '')?.color ?? colors.cinnabar;
                  return (
                    <AnimatedPressable
                      key={event.id}
                      onPress={() => {
                        pause();
                        setCurrentTime(parseDateString(event.date));
                        selectEvent(event.id);
                        onNavigate?.();
                      }}
                      style={styles.eventRow}
                    >
                      <Text style={styles.eventDate}>{event.date}</Text>
                      <View style={[styles.eventDot, { backgroundColor: color }]} />
                      <Text style={styles.eventName} numberOfLines={1}>
                        {resolveLocalized(event.name, locale)}
                      </Text>
                    </AnimatedPressable>
                  );
                })}
                {regionEvents.length === 0 ? (
                  <Text style={styles.empty}>{t('legend.noRegionEvents')}</Text>
                ) : null}
              </View>
            ) : null}
            {showEvents && regionEvents.length > 12 ? (
              <AnimatedPressable onPress={() => setShowAllEvents((value) => !value)}>
                <Text style={styles.eventsMore}>
                  {t(showAllEvents ? 'legend.showLessRegionEvents' : 'legend.showAllRegionEvents')}
                </Text>
              </AnimatedPressable>
            ) : null}
          </View>

          <View style={styles.eventsBlock}>
            <AnimatedPressable
              onPress={() => setShowRoutes((value) => !value)}
              style={styles.eventsToggle}
            >
              <Text style={styles.eventsTitle}>
                {t('legend.regionRoutes')} · {regionRoutes.length}
              </Text>
              <Text style={styles.eventsChevron}>{showRoutes ? '▾' : '▸'}</Text>
            </AnimatedPressable>
            {showRoutes ? (
              <View style={styles.eventsList}>
                {visibleRegionRoutes.map((route) => {
                  const entity = dataset.entitiesById.get(route.properties.entityId);
                  const name =
                    resolveLocalized(route.properties.name, locale) ||
                    resolveLocalized(entity?.name, locale) ||
                    route.properties.entityId;
                  return (
                    <AnimatedPressable
                      key={`${route.properties.entityId}:${route.properties.order}`}
                      onPress={() => {
                        pause();
                        setCurrentTime(parseDateString(route.properties.endDate));
                        focusRoute(route.properties.entityId, route.properties.order);
                        onNavigate?.();
                      }}
                      style={styles.eventRow}
                    >
                      <Text style={styles.eventDate}>
                        {shortRange(route.properties.startDate, route.properties.endDate)}
                      </Text>
                      <View
                        style={[
                          styles.eventDot,
                          { backgroundColor: entity?.color ?? colors.cinnabar },
                        ]}
                      />
                      <Text style={styles.eventName} numberOfLines={1}>
                        {name}
                      </Text>
                      <Text style={styles.routeType} numberOfLines={1}>
                        {segmentTypeLabel(route.properties.segmentType, locale)}
                      </Text>
                    </AnimatedPressable>
                  );
                })}
                {regionRoutes.length === 0 ? (
                  <Text style={styles.empty}>{t('legend.noRegionRoutes')}</Text>
                ) : null}
              </View>
            ) : null}
            {showRoutes && regionRoutes.length > 12 ? (
              <AnimatedPressable onPress={() => setShowAllRoutes((value) => !value)}>
                <Text style={styles.eventsMore}>
                  {t(showAllRoutes ? 'legend.showLessRegionRoutes' : 'legend.showAllRegionRoutes')}
                </Text>
              </AnimatedPressable>
            ) : null}
          </View>
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  root: { gap: spacing.sm },
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  title: { fontSize: 12, letterSpacing: 2, color: colors.inkSoft, opacity: 0.8 },
  headerActions: { flexDirection: 'row', gap: 6 },
  clear: {
    borderWidth: 1,
    borderColor: colors.ink + '18',
    borderRadius: radii.pill,
    paddingHorizontal: 8,
    paddingVertical: 3,
  },
  clearText: { fontSize: 10, color: colors.inkSoft },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  chip: {
    borderWidth: 1,
    borderColor: colors.ink + '18',
    borderRadius: radii.pill,
    paddingHorizontal: 8,
    paddingVertical: 4,
  },
  chipActive: { borderColor: colors.cinnabar + '88', backgroundColor: colors.cinnabar + '18' },
  chipPartial: { borderColor: colors.cinnabar + '55', backgroundColor: colors.cinnabar + '0d' },
  chipText: { fontSize: 10, color: colors.inkSoft },
  chipTextActive: { color: colors.cinnabar },
  children: { gap: 6 },
  search: {
    borderWidth: 1,
    borderColor: colors.ink + '18',
    borderRadius: radii.sm,
    paddingHorizontal: 8,
    paddingVertical: 5,
    fontSize: 11,
    color: colors.ink,
  },
  list: { maxHeight: 260 },
  group: { marginBottom: 6 },
  groupTitle: {
    fontSize: 9,
    letterSpacing: 1.4,
    color: colors.inkSoft,
    opacity: 0.45,
    paddingHorizontal: 4,
    paddingVertical: 3,
  },
  countyRow: { flexDirection: 'row', alignItems: 'center' },
  rowFlex: { flex: 1 },
  chevron: {
    width: 22,
    height: 26,
    alignItems: 'center',
    justifyContent: 'center',
  },
  chevronText: { fontSize: 10, color: colors.inkSoft, opacity: 0.5 },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 4,
    paddingVertical: 5,
    borderRadius: radii.sm,
  },
  placeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingLeft: 28,
    paddingRight: 6,
    paddingVertical: 4,
    borderRadius: radii.sm,
  },
  rowActive: { backgroundColor: colors.cinnabar + '14' },
  rowText: { fontSize: 10, color: colors.inkSoft },
  rowTextActive: { color: colors.cinnabar },
  countyText: { fontSize: 11, color: colors.inkSoft, fontWeight: '500' },
  modern: { flex: 1, fontSize: 9, color: colors.inkSoft, opacity: 0.55 },
  count: { fontSize: 9, color: colors.inkSoft, opacity: 0.6 },
  empty: { fontSize: 9, color: colors.inkSoft, opacity: 0.45, padding: 6 },
  hint: { fontSize: 9, lineHeight: 13, color: colors.inkSoft, opacity: 0.55 },
  eventsBlock: {
    borderTopWidth: 1,
    borderTopColor: colors.ink + '12',
    paddingTop: spacing.sm,
    gap: 4,
  },
  eventsToggle: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 4,
  },
  eventsTitle: { fontSize: 10, letterSpacing: 1, color: colors.inkSoft },
  eventsChevron: { fontSize: 10, color: colors.inkSoft, opacity: 0.5 },
  eventsList: { gap: 2 },
  eventRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingVertical: 4,
    paddingHorizontal: 2,
  },
  eventDate: { width: 82, fontSize: 8, color: colors.inkSoft, opacity: 0.55 },
  eventDot: { width: 6, height: 6, borderRadius: 3 },
  eventName: { flex: 1, fontSize: 10, color: colors.inkSoft },
  eventsMore: { fontSize: 9, color: colors.cinnabar, opacity: 0.8, paddingVertical: 4 },
  routeType: { width: 48, fontSize: 9, color: colors.inkSoft, opacity: 0.45, textAlign: 'right' },
});
