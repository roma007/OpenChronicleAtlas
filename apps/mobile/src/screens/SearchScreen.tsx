import {
  categoryLabel,
  collectCategories,
  parseDateString,
  resolveLocalized,
  searchEvents,
  type SearchHit,
} from '@atlas/shared';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { useEffect, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  FlatList,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import type { RootStackParamList } from '../navigation/types';
import { useAtlasStore } from '../stores/useAtlasStore';
import { colors, radii, spacing } from '../theme';
import { AnimatedPressable } from '../components/common/AnimatedPressable';
import { LanguageToggle } from '../components/common/LanguageToggle';
import { useI18n } from '../hooks/useI18n';

type Props = NativeStackScreenProps<RootStackParamList, 'Search'>;

export function SearchScreen({ navigation, route }: Props) {
  const searchIndex = useAtlasStore((state) => state.searchIndex);
  const loading = useAtlasStore((state) => state.searchLoading);
  const error = useAtlasStore((state) => state.searchError);
  const loadSearchData = useAtlasStore((state) => state.loadSearchData);
  const { locale, t } = useI18n();

  const [query, setQuery] = useState('');
  const [debounced, setDebounced] = useState('');
  const [atlasFilter, setAtlasFilter] = useState(route.params?.atlasId ?? '');
  const [category, setCategory] = useState('');
  const [from, setFrom] = useState('');
  const [to, setTo] = useState('');
  const [regionIds, setRegionIds] = useState<string[]>(route.params?.regions ?? []);
  const [regionLabel, setRegionLabel] = useState(route.params?.regionLabel ?? '');

  useEffect(() => {
    void loadSearchData();
  }, [loadSearchData]);

  useEffect(() => {
    const timer = setTimeout(() => setDebounced(query.trim()), 200);
    return () => clearTimeout(timer);
  }, [query]);

  const toTime = (value: string) => {
    if (!value) return undefined;
    try {
      return parseDateString(value);
    } catch {
      return undefined;
    }
  };

  const hits = useMemo(() => {
    if (!searchIndex || !debounced) return [];
    return searchEvents(debounced, searchIndex, {
      atlasId: atlasFilter || undefined,
      category: category || undefined,
      regionIds: regionIds.length > 0 ? regionIds : undefined,
      from: toTime(from),
      to: toTime(to),
      limit: 50,
    });
  }, [searchIndex, debounced, atlasFilter, category, regionIds, from, to]);

  const categories = useMemo(
    () =>
      searchIndex
        ? collectCategories(searchIndex.entries.map((entry) => entry.event))
        : [],
    [searchIndex],
  );

  const resetFilters = () => {
    setAtlasFilter('');
    setCategory('');
    setFrom('');
    setTo('');
    setRegionIds([]);
    setRegionLabel('');
  };

  const atlases = useMemo(() => {
    const map = new Map<string, { id: string; title: string }>();
    for (const entry of searchIndex?.entries ?? []) {
      if (!map.has(entry.atlasId)) {
        map.set(entry.atlasId, {
          id: entry.atlasId,
          title: resolveLocalized(entry.atlasTitle, locale),
        });
      }
    }
    return [...map.values()];
  }, [searchIndex, locale]);

  const openHit = (hit: SearchHit) => {
    navigation.navigate('Atlas', {
      atlasId: hit.atlasId,
      t: hit.event.date,
      event: hit.event.id,
      share: regionIds.length > 0 ? { regions: regionIds } : undefined,
    });
  };

  return (
    <SafeAreaView style={styles.safe} edges={['top', 'left', 'right']}>
      <View style={styles.header}>
        <View style={styles.topRow}>
          <AnimatedPressable style={styles.back} onPress={() => navigation.goBack()}>
            <Text style={styles.backText}>{t('nav.backToAtlases')}</Text>
          </AnimatedPressable>
          <LanguageToggle />
        </View>
        <Text style={styles.title}>{t('search.title')}</Text>
        <Text style={styles.subtitle}>{t('search.subtitle')}</Text>
        {regionIds.length > 0 && regionLabel ? (
          <View style={styles.regionChip}>
            <Text style={styles.regionChipText}>
              {t('search.regionFilter', { label: regionLabel })}
            </Text>
            <AnimatedPressable
              onPress={() => {
                setRegionIds([]);
                setRegionLabel('');
              }}
              accessibilityLabel={t('search.clearRegion')}
            >
              <Text style={styles.regionChipClose}>✕</Text>
            </AnimatedPressable>
          </View>
        ) : null}

        <TextInput
          value={query}
          onChangeText={setQuery}
          placeholder={t('search.placeholder')}
          placeholderTextColor={colors.inkSoft + '77'}
          style={styles.input}
          autoFocus
          returnKeyType="search"
        />

        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chips}>
          <AnimatedPressable
            onPress={() => setAtlasFilter('')}
            style={[styles.chip, !atlasFilter && styles.chipActive]}
          >
            <Text style={[styles.chipText, !atlasFilter && styles.chipTextActive]}>{t('search.allAtlases')}</Text>
          </AnimatedPressable>
          {atlases.map((atlas) => (
            <AnimatedPressable
              key={atlas.id}
              onPress={() => setAtlasFilter(atlas.id)}
              style={[styles.chip, atlasFilter === atlas.id && styles.chipActive]}
            >
              <Text
                style={[styles.chipText, atlasFilter === atlas.id && styles.chipTextActive]}
              >
                {atlas.title}
              </Text>
            </AnimatedPressable>
          ))}
        </ScrollView>

        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chips}>
          <AnimatedPressable
            onPress={() => setCategory('')}
            style={[styles.chip, !category && styles.chipActive]}
          >
            <Text style={[styles.chipText, !category && styles.chipTextActive]}>
              {t('search.allCategories')}
            </Text>
          </AnimatedPressable>
          {categories.map((item) => (
            <AnimatedPressable
              key={item}
              onPress={() => setCategory(item)}
              style={[styles.chip, category === item && styles.chipActive]}
            >
              <Text style={[styles.chipText, category === item && styles.chipTextActive]}>
                {categoryLabel(item, locale)}
              </Text>
            </AnimatedPressable>
          ))}
        </ScrollView>

        <View style={styles.dateRow}>
          <TextInput
            value={from}
            onChangeText={setFrom}
            placeholder={`${t('common.start')} YYYY-MM-DD`}
            placeholderTextColor={colors.inkSoft + '66'}
            style={styles.dateInput}
            keyboardType="numbers-and-punctuation"
          />
          <TextInput
            value={to}
            onChangeText={setTo}
            placeholder={`${t('common.end')} YYYY-MM-DD`}
            placeholderTextColor={colors.inkSoft + '66'}
            style={styles.dateInput}
            keyboardType="numbers-and-punctuation"
          />
          <AnimatedPressable onPress={resetFilters} style={styles.reset}>
            <Text style={styles.resetText}>{t('search.resetFilters')}</Text>
          </AnimatedPressable>
        </View>
      </View>

      {loading && !searchIndex ? (
        <ActivityIndicator color={colors.cinnabar} style={styles.loading} />
      ) : error ? (
        <View style={styles.emptyBox}>
          <Text style={styles.emptyTitle}>{t('search.errorTitle')}</Text>
          <Text style={styles.emptyText}>{error}</Text>
          <AnimatedPressable style={styles.retry} onPress={() => void loadSearchData()}>
            <Text style={styles.retryText}>{t('nav.retry')}</Text>
          </AnimatedPressable>
        </View>
      ) : !debounced ? (
        <View style={styles.emptyBox}>
          <Text style={styles.emptyTitle}>{t('search.promptTitle')}</Text>
          <Text style={styles.emptyText}>
            {t('search.promptBody')}
          </Text>
        </View>
      ) : (
        <FlatList
          data={hits}
          keyExtractor={(item) => `${item.atlasId}:${item.event.id}`}
          contentContainerStyle={styles.results}
          ListHeaderComponent={
            <Text style={styles.count}>{t(hits.length === 1 ? 'search.result' : 'search.results', {
              count: hits.length,
            })}</Text>
          }
          ListEmptyComponent={
            <View style={styles.emptyBox}>
              <Text style={styles.emptyTitle}>{t('search.emptyTitle')}</Text>
              <Text style={styles.emptyText}>{t('search.emptyBody')}</Text>
            </View>
          }
          renderItem={({ item }) => (
            <AnimatedPressable style={styles.result} onPress={() => openHit(item)}>
              <View style={styles.resultTitleRow}>
                <Text style={styles.resultTitle}>{resolveLocalized(item.event.name, locale)}</Text>
                <Text style={styles.resultDate}>{item.event.date.replace(/^0+/, '')}</Text>
              </View>
              <Text style={styles.resultSnippet} numberOfLines={2}>
                {item.snippet}
              </Text>
              <Text style={styles.resultMeta}>
                {resolveLocalized(item.atlasTitle, locale)} · {categoryLabel(item.event.category, locale)}
                {resolveLocalized(item.event.location.place, locale)
                  ? ` · ${resolveLocalized(item.event.location.place, locale)}`
                  : ''}
              </Text>
            </AnimatedPressable>
          )}
        />
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.parchment },
  header: { padding: spacing.lg, gap: spacing.sm },
  topRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  back: { alignSelf: 'flex-start', paddingVertical: 6 },
  backText: { color: colors.inkSoft, fontSize: 13 },
  title: { fontSize: 30, fontWeight: '700', color: colors.ink },
  subtitle: { fontSize: 13, color: colors.inkSoft },
  regionChip: {
    marginTop: spacing.sm,
    alignSelf: 'flex-start',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    borderWidth: 1,
    borderColor: colors.cinnabar + '66',
    backgroundColor: colors.cinnabar + '14',
    borderRadius: radii.pill,
    paddingHorizontal: 10,
    paddingVertical: 4,
  },
  regionChipText: { fontSize: 10, color: colors.cinnabar },
  regionChipClose: { fontSize: 10, color: colors.cinnabar, opacity: 0.7 },
  input: {
    marginTop: spacing.sm,
    borderWidth: 1,
    borderColor: colors.ink + '22',
    borderRadius: radii.md,
    paddingHorizontal: spacing.md,
    paddingVertical: 12,
    fontSize: 15,
    color: colors.ink,
    backgroundColor: colors.white,
  },
  chips: { gap: spacing.sm, paddingVertical: spacing.sm },
  dateRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  dateInput: {
    flex: 1,
    borderWidth: 1,
    borderColor: colors.ink + '18',
    borderRadius: radii.sm,
    paddingHorizontal: 8,
    paddingVertical: 6,
    fontSize: 10,
    color: colors.inkSoft,
    backgroundColor: colors.white,
  },
  reset: {
    borderWidth: 1,
    borderColor: colors.ink + '18',
    borderRadius: radii.pill,
    paddingHorizontal: 10,
    paddingVertical: 6,
  },
  resetText: { fontSize: 10, color: colors.inkSoft },
  chip: {
    borderWidth: 1,
    borderColor: colors.ink + '22',
    borderRadius: radii.pill,
    paddingHorizontal: 12,
    paddingVertical: 6,
  },
  chipActive: { backgroundColor: colors.cinnabar, borderColor: colors.cinnabar },
  chipText: { fontSize: 12, color: colors.inkSoft },
  chipTextActive: { color: colors.parchment },
  loading: { marginTop: spacing.xl },
  results: { padding: spacing.lg, paddingBottom: 40, gap: spacing.md },
  count: { fontSize: 12, color: colors.inkSoft, marginBottom: spacing.xs },
  result: {
    borderWidth: 1,
    borderColor: colors.ink + '14',
    borderRadius: radii.md,
    padding: spacing.md,
    backgroundColor: colors.white,
    gap: 6,
  },
  resultTitleRow: { flexDirection: 'row', justifyContent: 'space-between', gap: spacing.sm },
  resultTitle: { flex: 1, fontSize: 16, fontWeight: '600', color: colors.ink },
  resultDate: { fontSize: 11, color: colors.inkSoft },
  resultSnippet: { fontSize: 12, lineHeight: 19, color: colors.inkSoft },
  resultMeta: { fontSize: 10, color: colors.inkSoft, opacity: 0.7 },
  emptyBox: { padding: spacing.xl, alignItems: 'center', gap: spacing.sm },
  emptyTitle: { fontSize: 17, fontWeight: '600', color: colors.ink },
  emptyText: { fontSize: 13, lineHeight: 21, color: colors.inkSoft, textAlign: 'center' },
  retry: {
    marginTop: spacing.md,
    backgroundColor: colors.cinnabar,
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: radii.pill,
  },
  retryText: { color: colors.parchment, fontSize: 13 },
});
