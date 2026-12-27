import React, { useMemo } from 'react';
import { Modal, View, Text, ScrollView, Pressable, StyleSheet } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useDateRangeSelection } from '@/hooks/useDateRangeSelection';
import type { DateRangeMode, DateRangeValue, DateRangeContext } from '@/types/eventDate.model';
import { colors, spacing, typography, borderRadius } from '@/constants/theme';
import { closeOpenDateRange, formatRangeSelectionLabel, isSingleDayRange } from '@/utils/date-range-selection';
import { isAfterSearchDateHorizon, searchCalendarMonthCount } from '@/utils/search-date-horizon';

type Props = {
  open: boolean;
  mode: DateRangeMode;
  value: DateRangeValue;
  onChange: (range: DateRangeValue) => void;
  onClose: () => void;
  context?: DateRangeContext;
};

const formatMonthLabel = (date: Date) =>
  new Intl.DateTimeFormat('fr-FR', { month: 'long', year: 'numeric' }).format(date);

const getMonthDays = (year: number, month: number) => {
  const days: string[] = [];
  const date = new Date(Date.UTC(year, month, 1));
  while (date.getUTCMonth() === month) {
    days.push(date.toISOString().split('T')[0]);
    date.setUTCDate(date.getUTCDate() + 1);
  }
  return days;
};

const getFirstDayOffset = (date: string) => {
  const d = new Date(date);
  const day = d.getUTCDay(); // 0 (Sun) - 6
  return day === 0 ? 6 : day - 1; // start week on Monday
};

const isBetween = (date: string, start?: string | null, end?: string | null) => {
  if (!start) return false;
  const ts = new Date(date).getTime();
  const tsStart = new Date(start).getTime();
  const tsEnd = new Date(end || start).getTime();
  return ts >= tsStart && ts <= tsEnd;
};

export const DateRangePicker = ({ open, mode, value, onChange, onClose, context = 'search' }: Props) => {
  const { range, onDayPress, reset } = useDateRangeSelection(mode, value, open);
  const selectionLabel = formatRangeSelectionLabel(range);
  const searchHint = !selectionLabel
    ? 'Touchez un jour, ou un deuxième jour pour une période.'
    : isSingleDayRange(range)
      ? `${selectionLabel} · touchez un autre jour pour une période.`
      : selectionLabel;

  const months = useMemo(() => {
    const res: { id: string; year: number; month: number; label: string; days: string[] }[] = [];
    const now = new Date();
    const monthCount = searchCalendarMonthCount(now);
    for (let i = 0; i < monthCount; i++) {
      const current = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() + i, 1));
      const month = current.getUTCMonth();
      const year = current.getUTCFullYear();
      res.push({
        id: `${year}-${month}`,
        year,
        month,
        label: formatMonthLabel(current),
        days: getMonthDays(year, month),
      });
    }
    return res;
  }, []);

  const handleDayPress = (date: string) => {
    if (isAfterSearchDateHorizon(date)) return;
    onDayPress(date);
  };

  const handleValidate = () => {
    onChange(context === 'search' ? closeOpenDateRange(range) : range);
    onClose();
  };

  const handleReset = () => {
    reset();
    onChange({ startDate: null, endDate: null });
  };

  return (
    <Modal visible={open} animationType="slide" onRequestClose={onClose}>
      <SafeAreaView style={styles.safe}>
        <View style={styles.header}>
          <View style={styles.headerText}>
            <Text style={styles.title}>{context === 'creation' ? 'Choisir les dates' : 'Quand ?'}</Text>
            {context === 'search' ? (
              <Text style={styles.subtitle}>{searchHint}</Text>
            ) : null}
          </View>
          <Pressable onPress={onClose} hitSlop={8}>
            <Text style={styles.link}>Fermer</Text>
          </Pressable>
        </View>

        <ScrollView contentContainerStyle={styles.content}>
          {months.map((month) => (
            <View key={month.id} style={styles.month}>
              <Text style={styles.monthLabel}>{month.label}</Text>
              <View style={styles.weekHeader}>
                {['L', 'M', 'M', 'J', 'V', 'S', 'D'].map((d, idx) => (
                  <Text key={`${d}-${idx}`} style={styles.weekDay}>
                    {d}
                  </Text>
                ))}
              </View>
              <View style={styles.daysGrid}>
                {Array.from({ length: getFirstDayOffset(month.days[0]) }).map((_, idx) => (
                  <View key={`empty-${idx}`} style={styles.dayCell} />
                ))}
                {month.days.map((day) => {
                  const beyondHorizon = isAfterSearchDateHorizon(day);
                  const active = !beyondHorizon && isBetween(day, range.startDate, range.endDate);
                  const isStart = range.startDate === day;
                  const isEnd = (range.endDate || range.startDate) === day;
                  const isSingle = isStart && isEnd;
                  const showRange = active && !isSingle;
                  return (
                    <Pressable
                      key={day}
                      disabled={beyondHorizon}
                      style={styles.dayCell}
                      onPress={() => handleDayPress(day)}
                    >
                      {showRange && (
                        <View
                          pointerEvents="none"
                          style={[
                            styles.dayRangeBg,
                            isStart && styles.dayRangeStart,
                            isEnd && styles.dayRangeEnd,
                          ]}
                        />
                      )}
                      <View style={[styles.dayBubble, (isStart || isEnd) && styles.dayBubbleActive]}>
                        <Text
                          style={[
                            styles.dayText,
                            beyondHorizon && styles.dayTextDisabled,
                            active && styles.dayTextActive,
                            (isStart || isEnd) && styles.dayTextEndpoint,
                          ]}
                        >
                          {day.split('-')[2]}
                        </Text>
                      </View>
                    </Pressable>
                  );
                })}
              </View>
            </View>
          ))}
        </ScrollView>

        <View style={styles.footer}>
          <Pressable onPress={handleReset}>
            <Text style={styles.link}>Réinitialiser</Text>
          </Pressable>
          <Pressable style={styles.validateBtn} onPress={handleValidate}>
            <Text style={styles.validateText}>Valider</Text>
          </Pressable>
        </View>
      </SafeAreaView>
    </Modal>
  );
};

const styles = StyleSheet.create({
  safe: {
    flex: 1,
    backgroundColor: colors.brand.page,
  },
  header: {
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    paddingTop: spacing.xxl,
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: spacing.sm,
  },
  headerText: {
    flex: 1,
    gap: spacing.xs,
  },
  title: {
    ...typography.h4,
    color: colors.brand.text,
    fontWeight: '700',
  },
  subtitle: {
    ...typography.caption,
    color: colors.brand.textSecondary,
  },
  content: {
    padding: spacing.md,
    gap: spacing.lg,
  },
  month: {
    gap: spacing.sm,
  },
  monthLabel: {
    ...typography.body,
    color: colors.brand.text,
    fontWeight: '700',
    textTransform: 'capitalize',
  },
  weekHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingHorizontal: spacing.xs,
  },
  weekDay: {
    ...typography.caption,
    color: colors.brand.textSecondary,
    width: `${100 / 7}%`,
    textAlign: 'center',
  },
  daysGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
  },
  dayCell: {
    width: `${100 / 7}%`,
    aspectRatio: 1,
    alignItems: 'center',
    justifyContent: 'center',
    position: 'relative',
  },
  dayRangeBg: {
    position: 'absolute',
    left: 0,
    right: 0,
    height: 32,
    backgroundColor: 'rgba(124, 181, 24,0.16)',
    top: '50%',
    marginTop: -16,
  },
  dayRangeStart: {
    left: '50%',
    borderTopRightRadius: borderRadius.full,
    borderBottomRightRadius: borderRadius.full,
  },
  dayRangeEnd: {
    right: '50%',
    borderTopLeftRadius: borderRadius.full,
    borderBottomLeftRadius: borderRadius.full,
  },
  dayBubble: {
    width: 34,
    height: 34,
    borderRadius: borderRadius.full,
    alignItems: 'center',
    justifyContent: 'center',
  },
  dayBubbleActive: {
    backgroundColor: colors.brand.secondary,
  },
  dayText: {
    ...typography.body,
    color: colors.brand.text,
    fontWeight: '600',
  },
  dayTextDisabled: {
    color: colors.brand.textSecondary,
  },
  dayTextActive: {
    color: colors.brand.secondary,
  },
  dayTextEndpoint: {
    color: '#0f1719',
  },
  footer: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: spacing.md,
    borderTopWidth: 1,
    borderTopColor: 'rgba(255,255,255,0.1)',
  },
  validateBtn: {
    backgroundColor: colors.brand.secondary,
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.sm,
    borderRadius: borderRadius.full,
  },
  validateText: {
    ...typography.body,
    color: '#0f1719',
    fontWeight: '700',
  },
  link: {
    ...typography.body,
    color: colors.brand.secondary,
    fontWeight: '600',
  },
});
