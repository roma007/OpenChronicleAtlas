import { Component, type ErrorInfo, type ReactNode } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useI18n } from '../../hooks/useI18n';
import { colors, radii, spacing } from '../../theme';
import { AnimatedPressable } from '../common/AnimatedPressable';

interface ErrorBoundaryProps {
  children: ReactNode;
  /** 用户点击「重新加载」时调用，用于重置导航或其它外部状态。 */
  onReset?: () => void;
}

interface ErrorBoundaryState {
  failed: boolean;
  message: string | null;
  errorId: string | null;
}

function ErrorFallback({
  message,
  errorId,
  onReset,
}: {
  message: string | null;
  errorId: string | null;
  onReset: () => void;
}) {
  const { t } = useI18n();

  return (
    <SafeAreaView style={styles.safe}>
      <ScrollView contentContainerStyle={styles.content}>
        <Text style={styles.kicker}>OPENCHRONICLE ATLAS</Text>
        <Text style={styles.title}>{t('errorBoundary.title')}</Text>
        <Text style={styles.body}>{t('errorBoundary.body')}</Text>

        {errorId ? (
          <View style={styles.detailBox}>
            <Text style={styles.detail}>
              {t('errorBoundary.errorId')}: {errorId}
              {message ? `\n${message}` : ''}
            </Text>
          </View>
        ) : null}

        <AnimatedPressable style={styles.button} onPress={onReset}>
          <Text style={styles.buttonText}>{t('errorBoundary.reload')}</Text>
        </AnimatedPressable>
      </ScrollView>
    </SafeAreaView>
  );
}

/**
 * 应用级错误边界：渲染异常时展示可恢复的兜底页，
 * 与 Web 端 ErrorBoundary 的结构、文案保持一致。
 */
export class ErrorBoundary extends Component<
  ErrorBoundaryProps,
  ErrorBoundaryState
> {
  override state: ErrorBoundaryState = {
    failed: false,
    message: null,
    errorId: null,
  };

  static getDerivedStateFromError(error: Error): Partial<ErrorBoundaryState> {
    return {
      failed: true,
      message: error.message,
      errorId: Date.now().toString(36).toUpperCase(),
    };
  }

  override componentDidCatch(_error: Error, _info: ErrorInfo): void {
    // 保留错误边界的默认兜底，具体信息已在 state 中展示
  }

  private reset = () => {
    this.setState({ failed: false, message: null, errorId: null });
    this.props.onReset?.();
  };

  override render(): ReactNode {
    if (this.state.failed) {
      return (
        <ErrorFallback
          message={this.state.message}
          errorId={this.state.errorId}
          onReset={this.reset}
        />
      );
    }
    return this.props.children;
  }
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.parchment },
  content: {
    flexGrow: 1,
    justifyContent: 'center',
    paddingHorizontal: spacing.xl,
    paddingVertical: spacing.xl,
    gap: spacing.sm,
  },
  kicker: { fontSize: 11, letterSpacing: 3, color: colors.cinnabar, fontWeight: '600' },
  title: { fontSize: 26, fontWeight: '700', color: colors.ink, marginTop: spacing.sm },
  body: { fontSize: 14, lineHeight: 22, color: colors.inkSoft },
  detailBox: {
    marginTop: spacing.md,
    borderRadius: radii.sm,
    backgroundColor: colors.ink + '0D',
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
  },
  detail: { fontSize: 11, lineHeight: 17, color: colors.inkSoft },
  button: {
    marginTop: spacing.lg,
    alignSelf: 'flex-start',
    backgroundColor: colors.cinnabar,
    borderRadius: radii.pill,
    paddingHorizontal: 20,
    paddingVertical: 10,
  },
  buttonText: { color: colors.parchment, fontSize: 14, fontWeight: '600' },
});
