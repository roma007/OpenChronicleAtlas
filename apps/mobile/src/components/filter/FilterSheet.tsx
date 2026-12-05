import {
  applyEventFilters,
  categoryLabel,
  collectCategories,
  isValidDateString,
  resolveLocalized,
  routeStyleForSegmentType,
  segmentTypeLabel,
} from '@atlas/shared';
import { useEffect, useState } from 'react';
import {
  Modal,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { AnimatedPressable } from '../common/AnimatedPressable';
import { SegmentedTabs } from '../common/SegmentedTabs';
import { useAtlasStore } from '../../stores/useAtlasStore';
import { colors, radii, spacing } from '../../theme';
import { useI18n } from '../../hooks/useI18n';
import { RegionFilter } from './RegionFilter';

interface FilterSheetProps {
  visible: boolean;
  onClose: () => void;
}

export function FilterSheet({ visible, onClose }: FilterSheetProps) {
  const dataset = useAtlasStore((state) => state.dataset);
  const activeEntityIds = useAtlasStore((state) => state.activeEntityIds);
  const toggleEntity = useAtlasStore((state) => state.toggleEntity);
  const filters = useAtlasStore((state) => state.filters);
  const setFilters = useAtlasStore((state) => state.setFilters);
  const toggleCategory = useAtlasStore((state) => state.toggleCategory);
  const resetFilters = useAtlasStore((state) => state.resetFilters);
  const showTerritories = useAtlasStore((state) => state.showTerritories);
  const toggleTerritories = useAtlasStore((state) => state.toggleTerritories);
  const showAdminBoundaries = useAtlasStore((state) => state.showAdminBoundaries);
  const toggleAdminBoundaries = useAtlasStore((state) => state.toggleAdminBoundaries);
  const showRegionLabels = useAtlasStore((state) => state.showRegionLabels);
  const toggleRegionLabels = useAtlasStore((state) => state.toggleRegionLabels);
  const { locale, t } = useI18n();

  const [fromDraft, setFromDraft] = useState(filters.from ?? '');
  const [toDraft, setToDraft] = useState(filters.to ?? '');
  const [tab, setTab] = useState<'layers' | 'regions' | 'filters' | 'notes'>(
    'layers',
  );

  useEffect(() => {
    setFromDraft(filters.from ?? '');
    setToDraft(filters.to ?? '');
  }, [filters.from, filters.to]);

  if (!dataset) return null;

  // 只列有路线或事件的实体；纯疆域实体没有可切换的图层。
  // 标记 legend: false 的实体（如海防线）只作为地图背景，不进入图层列表。
  const legendRoutes = dataset.routes.filter((route) => {
    const entity = dataset.entitiesById.get(route.properties.entityId);
    return entity?.extensions?.legend !== false;
  });
  const entitiesWithData = new Set([
    ...legendRoutes.map((route) => route.properties.entityId),
    ...dataset.events.flatMap((event) => event.entityIds),
  ]);
  const entities = dataset.manifest.entities
    .filter(
      (entity) =>
        entity.extensions?.legend !== false && entitiesWithData.has(entity.id),
    )
    .sort((a, b) => (a.order ?? 0) - (b.order ?? 0));
  const notes = Array.isArray(dataset.manifest.extensions?.notes)
    ? (dataset.manifest.extensions.notes as Array<{ zh: string; en?: string }>)
    : [];
  const categories = collectCategories(dataset.events);
  const segmentTypes = [
    ...new Set(
      legendRoutes
        .map((route) => route.properties.segmentType)
        .filter((type): type is NonNullable<typeof type> => Boolean(type)),
    ),
  ];
  const filtered = applyEventFilters(dataset.events, filters).filter((event) =>
    event.entityIds.some((id) => activeEntityIds.has(id)),
  );

  const applyDates = () => {
    setFilters({
      ...filters,
      from: isValidDateString(fromDraft) ? fromDraft : undefined,
      to: isValidDateString(toDraft) ? toDraft : undefined,
    });
  };

  return (
    <Modal visible={visible} animationType="slide" presentationStyle={Platform.OS === 'ios' ? 'pageSheet' : 'fullScreen'} onRequestClose={onClose}>
      <SafeAreaView style={styles.safe} edges={['top', 'left', 'right', 'bottom']}>
        <View style={styles.header}>
          <Text style={styles.title}>{t('atlas.filters')}</Text>
          <AnimatedPressable style={styles.close} onPress={onClose}>
            <Text style={styles.closeText}>✕</Text>
          </AnimatedPressable>
        </View>

        <View style={styles.tabBar}>
          <SegmentedTabs
            items={[
              { id: 'layers' as const, label: t('legend.tab.layers') },
              { id: 'regions' as const, label: t('legend.tab.regions') },
              { id: 'filters' as const, label: t('legend.tab.filters') },
              { id: 'notes' as const, label: t('legend.tab.notes') },
            ]}
            value={tab}
            onChange={setTab}
            accessibilityLabel={t('legend.layers')}
            fullWidth
          />
        </View>

        <ScrollView contentContainerStyle={styles.content}>
          {tab === 'layers' ? (
            <>
              <View style={styles.sectionHeader}>
                <Text style={styles.sectionTitle}>{t('legend.layers')}</Text>
                <Text style={styles.count}>
                  {filtered.length} / {dataset.events.length}
                </Text>
              </View>
              {entities.map((entity) => {
                const active = activeEntityIds.has(entity.id);
                return (
                  <AnimatedPressable
                    key={entity.id}
                    style={styles.entityRow}
                    onPress={() => toggleEntity(entity.id)}
                    accessibilityRole="button"
                    accessibilityState={{ selected: active }}
                  >
                    <View
                      style={[
                        styles.entityDot,
                        { backgroundColor: entity.color, opacity: active ? 1 : 0.3 },
                      ]}
                    />
                    <Text style={[styles.entityName, !active && styles.dim]}>
                      {resolveLocalized(entity.name, locale)}
                    </Text>
                    <Text style={styles.check}>{active ? '✓' : ''}</Text>
                  </AnimatedPressable>
                );
              })}

              {dataset.territories.some(
                (feature) => feature.properties.extensions?.kind !== 'admin-boundary',
              ) ? (
                <AnimatedPressable
                  style={styles.adminToggle}
                  onPress={toggleTerritories}
                  accessibilityRole="button"
                  accessibilityState={{ selected: showTerritories }}
                >
                  <Text
                    style={[
                      styles.adminToggleText,
                      showTerritories && styles.adminToggleActive,
                    ]}
                  >
                    {t('legend.territories')} ·{' '}
                    {t(showTerritories ? 'legend.on' : 'legend.off')}
                  </Text>
                </AnimatedPressable>
              ) : null}

              {dataset.territories.some(
                (feature) => feature.properties.extensions?.kind === 'admin-boundary',
              ) ? (
                <AnimatedPressable
                  style={styles.adminToggle}
                  onPress={toggleAdminBoundaries}
                  accessibilityRole="button"
                  accessibilityState={{ selected: showAdminBoundaries }}
                >
                  <Text
                    style={[
                      styles.adminToggleText,
                      showAdminBoundaries && styles.adminToggleActive,
                    ]}
                  >
                    {t('legend.adminBoundaries')} ·{' '}
                    {t(showAdminBoundaries ? 'legend.on' : 'legend.off')}
                  </Text>
                </AnimatedPressable>
              ) : null}

              {dataset.regions.length > 0 ? (
                <AnimatedPressable
                  style={styles.adminToggle}
                  onPress={toggleRegionLabels}
                  accessibilityRole="button"
                  accessibilityState={{ selected: showRegionLabels }}
                >
                  <Text
                    style={[
                      styles.adminToggleText,
                      showRegionLabels && styles.adminToggleActive,
                    ]}
                  >
                    {t('legend.regionLabels')} ·{' '}
                    {t(showRegionLabels ? 'legend.on' : 'legend.off')}
                  </Text>
                </AnimatedPressable>
              ) : null}
              {showRegionLabels ? (
                <Text style={styles.labelHint}>{t('legend.regionLabelHint')}</Text>
              ) : null}

              <View style={styles.divider} />

              <Text style={styles.sectionTitle}>{t('legend.routeStyles')}</Text>
              <View style={styles.segmentList}>
                {segmentTypes.map((type) => {
                  const style = routeStyleForSegmentType(type);
                  return (
                    <View key={type} style={styles.segmentRow}>
                      <View
                        style={[
                          styles.segmentLine,
                          {
                            borderStyle:
                              style.dash === 'dotted'
                                ? 'dotted'
                                : style.dash === 'dashed'
                                  ? 'dashed'
                                  : 'solid',
                            borderTopWidth: style.weight,
                          },
                        ]}
                      />
                      <Text style={styles.segmentLabel}>
                        {segmentTypeLabel(type, locale)}
                      </Text>
                    </View>
                  );
                })}
              </View>
            </>
          ) : null}

          {tab === 'regions' ? <RegionFilter onNavigate={onClose} /> : null}

          {tab === 'filters' ? (
            <>
              <Text style={styles.sectionTitle}>{t('common.category')}</Text>
              <View style={styles.chips}>
                {categories.map((category) => {
                  const active = filters.categories.includes(category);
                  return (
                    <AnimatedPressable
                      key={category}
                      style={[styles.chip, active && styles.chipActive]}
                      onPress={() => toggleCategory(category)}
                      accessibilityRole="button"
                      accessibilityState={{ selected: active }}
                    >
                      <Text style={[styles.chipText, active && styles.chipTextActive]}>
                        {categoryLabel(category, locale)}
                      </Text>
                    </AnimatedPressable>
                  );
                })}
              </View>

              <View style={styles.divider} />

              <Text style={styles.sectionTitle}>{t('common.time')}</Text>
              <View style={styles.dateRow}>
                <TextInput
                  value={fromDraft}
                  onChangeText={setFromDraft}
                  onEndEditing={applyDates}
                  placeholder={`${t('common.start')} YYYY-MM-DD`}
                  placeholderTextColor={colors.inkSoft + '66'}
                  style={styles.dateInput}
                  keyboardType="numbers-and-punctuation"
                />
                <TextInput
                  value={toDraft}
                  onChangeText={setToDraft}
                  onEndEditing={applyDates}
                  placeholder={`${t('common.end')} YYYY-MM-DD`}
                  placeholderTextColor={colors.inkSoft + '66'}
                  style={styles.dateInput}
                  keyboardType="numbers-and-punctuation"
                />
              </View>

              <Text style={styles.hint}>{t('legend.hint')}</Text>

              <AnimatedPressable
                style={styles.reset}
                onPress={() => {
                  resetFilters();
                  setFromDraft('');
                  setToDraft('');
                }}
              >
                <Text style={styles.resetText}>{t('legend.reset')}</Text>
              </AnimatedPressable>
            </>
          ) : null}

          {tab === 'notes' ? (
            notes.length > 0 ? (
              <>
                <Text style={styles.sectionTitle}>{t('legend.notes')}</Text>
                {notes.map((note, index) => (
                  <Text key={index} style={styles.note}>
                    {resolveLocalized(note, locale)}
                  </Text>
                ))}
              </>
            ) : (
              <Text style={styles.hint}>{t('legend.notesEmpty')}</Text>
            )
          ) : null}
        </ScrollView>
      </SafeAreaView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.parchment },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.md,
  },
  title: { fontSize: 22, fontWeight: '700', color: colors.ink },
  close: {
    width: 32,
    height: 32,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: colors.ink + '22',
    alignItems: 'center',
    justifyContent: 'center',
  },
  closeText: { color: colors.inkSoft },
  tabBar: { paddingHorizontal: spacing.lg, paddingBottom: spacing.sm },
  content: { padding: spacing.lg, paddingBottom: 40, gap: spacing.sm },
  sectionHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  sectionTitle: { fontSize: 12, letterSpacing: 2, color: colors.inkSoft, opacity: 0.8 },
  count: { fontSize: 11, color: colors.inkSoft },
  entityRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    paddingVertical: 8,
  },
  entityDot: { width: 10, height: 10, borderRadius: 5 },
  entityName: { flex: 1, fontSize: 14, color: colors.ink },
  dim: { opacity: 0.4 },
  check: { fontSize: 13, color: colors.cinnabar },
  note: {
    fontSize: 12,
    lineHeight: 19,
    color: colors.inkSoft,
    backgroundColor: colors.ink + '08',
    borderRadius: radii.sm,
    paddingHorizontal: 10,
    paddingVertical: 8,
  },
  segmentList: { marginTop: spacing.sm, gap: spacing.xs },
  segmentRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  segmentLine: {
    width: 24,
    borderTopColor: colors.cinnabar,
    marginTop: -1,
  },
  segmentLabel: { fontSize: 12, color: colors.inkSoft },
  divider: { height: 1, backgroundColor: colors.ink + '12', marginVertical: spacing.md },
  adminToggle: {
    marginTop: spacing.xs,
    borderWidth: 1,
    borderColor: colors.ink + '18',
    borderRadius: radii.sm,
    paddingHorizontal: 10,
    paddingVertical: 7,
    alignSelf: 'flex-start',
  },
  adminToggleText: { fontSize: 11, color: colors.inkSoft },
  adminToggleActive: { color: colors.cinnabar },
  labelHint: { fontSize: 9, color: colors.inkSoft, opacity: 0.5, marginTop: 2 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm, marginTop: spacing.sm },
  chip: {
    borderWidth: 1,
    borderColor: colors.ink + '22',
    borderRadius: radii.pill,
    paddingHorizontal: 12,
    paddingVertical: 6,
  },
  chipActive: { backgroundColor: colors.cinnabar + '16', borderColor: colors.cinnabar + '66' },
  chipText: { fontSize: 12, color: colors.inkSoft },
  chipTextActive: { color: colors.cinnabar },
  dateRow: { flexDirection: 'row', gap: spacing.sm, marginTop: spacing.sm },
  dateInput: {
    flex: 1,
    borderWidth: 1,
    borderColor: colors.ink + '18',
    borderRadius: radii.sm,
    paddingHorizontal: 10,
    paddingVertical: 8,
    fontSize: 12,
    color: colors.inkSoft,
    backgroundColor: colors.white,
  },
  hint: { fontSize: 11, lineHeight: 17, color: colors.inkSoft, opacity: 0.7, marginTop: spacing.sm },
  reset: {
    marginTop: spacing.lg,
    alignSelf: 'flex-start',
    borderWidth: 1,
    borderColor: colors.ink + '22',
    borderRadius: radii.pill,
    paddingHorizontal: 16,
    paddingVertical: 8,
  },
  resetText: { fontSize: 12, color: colors.inkSoft },
});
