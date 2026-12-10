import type { MapViewRef } from 'expo-gaode-map';
import { Modal, Pressable, StyleSheet, Text, View } from 'react-native';
import type { RefObject } from 'react';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { clampPitch, defaultAngleFor, normalizeRotation, type MapAngle, type RouteCurveStrength } from '@atlas/shared';
import { AnimatedPressable } from '../common/AnimatedPressable';
import { SegmentedTabs } from '../common/SegmentedTabs';
import { useI18n } from '../../hooks/useI18n';
import { useReducedMotion } from '../../hooks/useReducedMotion';
import {
  useAtlasStore,
  type BasemapMode,
  type OrbitSpeed,
} from '../../stores/useAtlasStore';
import { colors, radii, spacing } from '../../theme';

const PITCH_PRESETS = [0, 30, 45, 60] as const;
const ROTATION_PRESETS = [0, 90, 180, 270] as const;

interface Props {
  visible: boolean;
  onClose: () => void;
  mapRef: RefObject<MapViewRef | null>;
}

/** 移动端「地图」设置：底图、俯仰、旋转、镜头。 */
export function MapSettingsSheet({ visible, onClose, mapRef }: Props) {
  const { t } = useI18n();
  const insets = useSafeAreaInsets();
  const reducedMotion = useReducedMotion();
  const basemap = useAtlasStore((state) => state.basemap);
  const routeCurve = useAtlasStore((state) => state.routeCurve);
  const setRouteCurve = useAtlasStore((state) => state.setRouteCurve);
  const mapAngle = useAtlasStore((state) => state.mapAngle);
  const setBasemap = useAtlasStore((state) => state.setBasemap);
  const setMapAngle = useAtlasStore((state) => state.setMapAngle);
  const cinematicFollow = useAtlasStore((state) => state.cinematicFollow);
  const cinematicOrbit = useAtlasStore((state) => state.cinematicOrbit);
  const cinematicOrbitSpeed = useAtlasStore((state) => state.cinematicOrbitSpeed);
  const setCinematicFollow = useAtlasStore((state) => state.setCinematicFollow);
  const setCinematicOrbit = useAtlasStore((state) => state.setCinematicOrbit);
  const setCinematicOrbitSpeed = useAtlasStore(
    (state) => state.setCinematicOrbitSpeed,
  );
  const closeCinematic = useAtlasStore((state) => state.closeCinematic);

  const apply = (next: Partial<MapAngle>) => {
    const merged: MapAngle = {
      pitch: clampPitch(next.pitch ?? mapAngle.pitch),
      rotation: normalizeRotation(next.rotation ?? mapAngle.rotation),
    };
    setMapAngle(merged);
    void mapRef.current?.moveCamera(
      { tilt: merged.pitch, bearing: merged.rotation },
      0,
    );
  };

  const basemapOptions: Array<{ id: BasemapMode; label: string }> = [
    { id: 'standard', label: t('atlas.basemap.standard') },
    { id: 'satellite', label: t('atlas.basemap.satellite') },
  ];

  const routeCurveOptions: Array<{ id: RouteCurveStrength; label: string }> = [
    { id: 'off', label: t('map.routeCurve.off') },
    { id: 'light', label: t('map.routeCurve.light') },
    { id: 'medium', label: t('map.routeCurve.medium') },
    { id: 'strong', label: t('map.routeCurve.strong') },
  ];

  return (
    <Modal
      visible={visible}
      transparent
      animationType="slide"
      onRequestClose={onClose}
    >
      <Pressable style={styles.backdrop} onPress={onClose} />
      <View style={[styles.sheet, { paddingBottom: insets.bottom + spacing.lg }]}>
        <View style={styles.handle} />
        <View style={styles.headerRow}>
          <Text style={styles.title}>{t('map.view')}</Text>
          <View style={styles.headerActions}>
            <AnimatedPressable
              style={styles.resetButton}
              onPress={() => apply(defaultAngleFor(basemap))}
            >
              <Text style={styles.resetText}>{t('map.reset')}</Text>
            </AnimatedPressable>
            <AnimatedPressable style={styles.closeButton} onPress={onClose}>
              <Text style={styles.closeText}>×</Text>
            </AnimatedPressable>
          </View>
        </View>

        <Text style={styles.label}>{t('atlas.basemap')}</Text>
        <View style={styles.basemapTabs}>
          <SegmentedTabs
            items={basemapOptions}
            value={basemap}
            onChange={setBasemap}
            accessibilityLabel={t('atlas.basemap')}
            fullWidth
          />
        </View>

        <Text style={styles.label}>{t('map.routeCurve')}</Text>
        <View style={styles.basemapTabs}>
          <SegmentedTabs
            items={routeCurveOptions}
            value={routeCurve}
            onChange={setRouteCurve}
            accessibilityLabel={t('map.routeCurve')}
            fullWidth
          />
        </View>

        <View style={styles.labelRow}>
          <Text style={styles.label}>{t('map.pitch')}</Text>
          <Text style={styles.value}>{Math.round(mapAngle.pitch)}°</Text>
        </View>
        <View style={styles.row}>
          {PITCH_PRESETS.map((preset) => (
            <AnimatedPressable
              key={preset}
              onPress={() => apply({ pitch: preset })}
              style={[
                styles.chip,
                Math.round(mapAngle.pitch) === preset && styles.chipActive,
              ]}
            >
              <Text
                style={[
                  styles.chipText,
                  Math.round(mapAngle.pitch) === preset && styles.chipTextActive,
                ]}
              >
                {preset}°
              </Text>
            </AnimatedPressable>
          ))}
          <AnimatedPressable
            onPress={() => apply({ pitch: mapAngle.pitch - 5 })}
            style={styles.stepButton}
          >
            <Text style={styles.stepText}>−</Text>
          </AnimatedPressable>
          <AnimatedPressable
            onPress={() => apply({ pitch: mapAngle.pitch + 5 })}
            style={styles.stepButton}
          >
            <Text style={styles.stepText}>＋</Text>
          </AnimatedPressable>
        </View>

        <View style={styles.labelRow}>
          <Text style={styles.label}>{t('map.rotation')}</Text>
          <Text style={styles.value}>{Math.round(mapAngle.rotation)}°</Text>
        </View>
        <View style={styles.row}>
          {ROTATION_PRESETS.map((preset) => (
            <AnimatedPressable
              key={preset}
              onPress={() => apply({ rotation: preset })}
              style={[
                styles.chip,
                Math.round(mapAngle.rotation) === preset && styles.chipActive,
              ]}
            >
              <Text
                style={[
                  styles.chipText,
                  Math.round(mapAngle.rotation) === preset && styles.chipTextActive,
                ]}
              >
                {preset}°
              </Text>
            </AnimatedPressable>
          ))}
          <AnimatedPressable
            onPress={() => apply({ rotation: mapAngle.rotation - 15 })}
            style={styles.stepButton}
          >
            <Text style={styles.stepText}>−</Text>
          </AnimatedPressable>
          <AnimatedPressable
            onPress={() => apply({ rotation: mapAngle.rotation + 15 })}
            style={styles.stepButton}
          >
            <Text style={styles.stepText}>＋</Text>
          </AnimatedPressable>
        </View>
        <AnimatedPressable
          onPress={() => apply({ rotation: 0 })}
          style={styles.wideButton}
        >
          <Text style={styles.wideButtonText}>{t('map.north')}</Text>
        </AnimatedPressable>

        <View style={styles.divider} />

        <View style={styles.labelRow}>
          <Text style={styles.label}>{t('map.camera')}</Text>
          {cinematicFollow || cinematicOrbit ? (
            <AnimatedPressable onPress={closeCinematic} style={styles.linkButton}>
              <Text style={styles.linkText}>{t('map.camera.close')}</Text>
            </AnimatedPressable>
          ) : null}
        </View>
        <View style={styles.row}>
          <AnimatedPressable
            onPress={() => setCinematicFollow(!cinematicFollow)}
            style={[styles.checkRow, cinematicFollow && styles.checkRowActive]}
          >
            <View style={[styles.checkBox, cinematicFollow && styles.checkBoxActive]}>
              {cinematicFollow ? <Text style={styles.checkMark}>✓</Text> : null}
            </View>
            <Text style={styles.checkLabel}>{t('map.camera.follow')}</Text>
          </AnimatedPressable>
        </View>
        <View style={styles.row}>
          <AnimatedPressable
            disabled={reducedMotion}
            onPress={() => setCinematicOrbit(!cinematicOrbit)}
            style={[
              styles.checkRow,
              cinematicOrbit && styles.checkRowActive,
              reducedMotion && styles.disabled,
            ]}
          >
            <View style={[styles.checkBox, cinematicOrbit && styles.checkBoxActive]}>
              {cinematicOrbit ? <Text style={styles.checkMark}>✓</Text> : null}
            </View>
            <Text style={styles.checkLabel}>{t('map.camera.orbit')}</Text>
          </AnimatedPressable>
        </View>
        {cinematicOrbit ? (
          <View style={styles.row}>
            {(
              [
                ['slow', 'map.camera.speed.slow'],
                ['medium', 'map.camera.speed.medium'],
                ['fast', 'map.camera.speed.fast'],
              ] as const
            ).map(([speed, key]) => (
              <AnimatedPressable
                key={speed}
                onPress={() => setCinematicOrbitSpeed(speed as OrbitSpeed)}
                style={[
                  styles.chip,
                  cinematicOrbitSpeed === speed && styles.chipActive,
                ]}
              >
                <Text
                  style={[
                    styles.chipText,
                    cinematicOrbitSpeed === speed && styles.chipTextActive,
                  ]}
                >
                  {t(key)}
                </Text>
              </AnimatedPressable>
            ))}
          </View>
        ) : null}
        <Text style={styles.hint}>
          {reducedMotion ? t('map.camera.reduced') : t('map.camera.hintMobile')}
        </Text>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    ...StyleSheet.absoluteFill,
    backgroundColor: colors.overlay,
  },
  sheet: {
    marginTop: 'auto',
    backgroundColor: colors.parchment,
    borderTopLeftRadius: radii.lg,
    borderTopRightRadius: radii.lg,
    paddingHorizontal: spacing.lg,
    paddingTop: spacing.sm,
    gap: spacing.xs,
  },
  handle: {
    alignSelf: 'center',
    width: 40,
    height: 4,
    borderRadius: 2,
    backgroundColor: colors.ink + '33',
    marginBottom: spacing.sm,
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: spacing.xs,
  },
  headerActions: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  resetButton: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: radii.pill,
    borderWidth: 1,
    borderColor: colors.ink + '18',
  },
  resetText: { fontSize: 10, color: colors.inkSoft },
  title: {
    fontFamily: 'serif',
    fontSize: 18,
    fontWeight: '600',
    letterSpacing: 2,
    color: colors.ink,
  },
  closeButton: {
    width: 30,
    height: 30,
    borderRadius: 15,
    borderWidth: 1,
    borderColor: colors.ink + '22',
    alignItems: 'center',
    justifyContent: 'center',
  },
  closeText: { fontSize: 18, color: colors.inkSoft, lineHeight: 20 },
  label: { fontSize: 11, color: colors.inkSoft, letterSpacing: 1 },
  labelRow: {
    marginTop: spacing.sm,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  value: { fontSize: 11, color: colors.ink, fontWeight: '600' },
  row: { flexDirection: 'row', alignItems: 'center', gap: 6, flexWrap: 'wrap' },
  basemapTabs: { marginTop: spacing.sm },
  chip: {
    minWidth: 48,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: radii.pill,
    borderWidth: 1,
    borderColor: colors.ink + '18',
    alignItems: 'center',
  },
  chipActive: {
    borderColor: colors.cinnabar + '88',
    backgroundColor: colors.cinnabar + '14',
  },
  chipText: { fontSize: 11, color: colors.inkSoft },
  chipTextActive: { color: colors.cinnabar, fontWeight: '600' },
  stepButton: {
    width: 32,
    height: 30,
    borderRadius: radii.pill,
    borderWidth: 1,
    borderColor: colors.ink + '18',
    alignItems: 'center',
    justifyContent: 'center',
  },
  stepText: { fontSize: 15, color: colors.inkSoft },
  wideButton: {
    marginTop: spacing.sm,
    paddingVertical: 8,
    borderRadius: radii.md,
    borderWidth: 1,
    borderColor: colors.ink + '18',
    alignItems: 'center',
  },
  wideButtonText: { fontSize: 11, color: colors.inkSoft },
  divider: {
    marginVertical: spacing.sm,
    height: 1,
    backgroundColor: colors.ink + '14',
  },
  checkRow: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 10,
    paddingVertical: 8,
    borderRadius: radii.md,
    borderWidth: 1,
    borderColor: colors.ink + '14',
  },
  checkRowActive: {
    borderColor: colors.cinnabar + '66',
    backgroundColor: colors.cinnabar + '0D',
  },
  checkBox: {
    width: 14,
    height: 14,
    borderRadius: 3,
    borderWidth: 1,
    borderColor: colors.ink + '44',
    alignItems: 'center',
    justifyContent: 'center',
  },
  checkBoxActive: {
    backgroundColor: colors.cinnabar,
    borderColor: colors.cinnabar,
  },
  checkMark: { fontSize: 9, color: colors.parchment, lineHeight: 11 },
  checkLabel: { fontSize: 11, color: colors.ink },
  disabled: { opacity: 0.45 },
  linkButton: {
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: radii.pill,
    borderWidth: 1,
    borderColor: colors.ink + '18',
  },
  linkText: { fontSize: 10, color: colors.inkSoft },
  hint: { marginTop: spacing.xs, fontSize: 10, lineHeight: 15, color: colors.inkSoft + 'AA' },
});
