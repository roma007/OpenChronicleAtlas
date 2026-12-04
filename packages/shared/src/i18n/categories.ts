import type { Locale } from './locale';

interface CategoryLabel {
  zh: string;
  en: string;
}

const CATEGORY_LABELS: Record<string, CategoryLabel> = {
  行军: { zh: '行军', en: 'March' },
  战斗: { zh: '战斗', en: 'Battle' },
  重要会议: { zh: '重要会议', en: 'Key meeting' },
  会师: { zh: '会师', en: 'Link-up' },
  航行: { zh: '航行', en: 'Voyage' },
  外交: { zh: '外交', en: 'Diplomacy' },
  政策: { zh: '政策', en: 'Policy' },
  册封: { zh: '册封', en: 'Investiture' },
  朝贡: { zh: '朝贡', en: 'Tribute' },
  贸易: { zh: '贸易', en: 'Trade' },
  制度: { zh: '制度', en: 'Institution' },
  建制: { zh: '建制', en: 'Organisation' },
  技术: { zh: '技术', en: 'Technology' },
  人物: { zh: '人物', en: 'People' },
  宗教: { zh: '宗教', en: 'Religion' },
  求法: { zh: '求法', en: 'Pilgrimage' },
  出生: { zh: '出生', en: 'Birth' },
  家庭: { zh: '家庭', en: 'Family' },
  科举: { zh: '科举', en: 'Examination' },
  仕宦: { zh: '仕宦', en: 'Official career' },
  贬谪: { zh: '贬谪', en: 'Exile' },
  游历: { zh: '游历', en: 'Travel' },
  创作: { zh: '创作', en: 'Writing' },
  逝世: { zh: '逝世', en: 'Death' },
};

export function categoryLabel(category: string, locale: Locale): string {
  return CATEGORY_LABELS[category]?.[locale] ?? category;
}

/** 搜索索引使用：同时包含中英文分类名 */
export function categorySearchText(category: string): string {
  const labels = CATEGORY_LABELS[category];
  if (!labels) return category;
  return `${labels.zh} ${labels.en}`;
}

export function knownCategories(): string[] {
  return Object.keys(CATEGORY_LABELS);
}
