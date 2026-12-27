import React, { useMemo, useRef } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import { colors, typography } from '@/constants/theme';
import type { DateRangeValue } from '@/types/eventDate.model';
import { nextDateRangeOnDayPress, toDateOnlyString } from '@/utils/date-range-selection';
import { searchCalendarMonthCount, searchDateHorizonEnd } from '@/utils/search-date-horizon';

const monthName = new Intl.DateTimeFormat('fr-FR', { month: 'long', year: 'numeric' });
const fullDate = new Intl.DateTimeFormat('fr-FR', { dateStyle: 'full' });

function buildMonths(first: string, lastDay: string, monthCount: number) {
  const origin = new Date(first + '-01T12:00:00');
  return Array.from({ length: monthCount }, (_, index) => {
    const year = origin.getFullYear();
    const month = origin.getMonth() + index;
    const start = new Date(year, month, 1, 12);
    const offset = (start.getDay() + 6) % 7;
    const count = new Date(year, month + 1, 0).getDate();
    const weeks = Array.from({ length: Math.ceil((offset + count) / 7) }, (_, row) =>
      Array.from({ length: 7 }, (_, col) => {
        const number = row * 7 + col - offset + 1;
        if (number < 1 || number > count) return null;
        const day = new Date(year, month, number, 12);
        const id = toDateOnlyString(day);
        if (id > lastDay) return null;
        return { number, id, label: fullDate.format(day) };
      }),
    );
    return { title: monthName.format(start), weeks };
  });
}

type Props = { height: number; value: DateRangeValue; onChange: (range: DateRangeValue) => void };

export const SearchCalendar = React.memo(function SearchCalendar({ value, onChange, height }: Props) {
  const todayDate = new Date();
  const today = toDateOnlyString(todayDate);
  const first = today.slice(0, 7);
  const lastDay = searchDateHorizonEnd(todayDate);
  const monthCount = searchCalendarMonthCount(todayDate);
  const months = useMemo(() => buildMonths(first, lastDay, monthCount), [first, lastDay, monthCount]);
  const { width } = useWindowDimensions();
  const diameter = Math.max(30, Math.min(40, Math.floor((width - 66) / 7)));
  const scroll = useRef<ScrollView>(null);
  const initialMonth = useRef(value.startDate?.slice(0, 7));
  const start = value.startDate;
  const end = value.endDate || start;

  return (
    <View>
      <View style={styles.week} accessible={false}>
        {['L', 'M', 'M', 'J', 'V', 'S', 'D'].map((letter, i) => (
          <Text key={i} style={styles.weekday}>{letter}</Text>
        ))}
      </View>
      <ScrollView
        ref={scroll}
        nestedScrollEnabled
        style={{ height }}
        showsVerticalScrollIndicator={false}
      >
        {months.map(({ title, weeks }) => (
          <View key={title} style={styles.month} onLayout={({ nativeEvent }) => {
            if (initialMonth.current && weeks[0][6]?.id.startsWith(initialMonth.current)) {
              scroll.current?.scrollTo({ y: nativeEvent.layout.y, animated: false });
              initialMonth.current = undefined;
            }
          }}>
            <Text accessibilityRole="header" style={styles.monthTitle}>{title}</Text>
            {weeks.map((week, row) => (
              <View key={row} style={styles.week}>
                {week.map((day, column) => {
                  if (!day) return <View key={column} style={styles.cell} />;
                  const endpoint = day.id === start || day.id === end;
                  const selected = !!start && !!end && day.id >= start && day.id <= end;
                  return (
                    <Pressable key={day.id} accessibilityRole="button"
                      accessibilityLabel={day.label} accessibilityState={{ selected }}
                      onPress={() => onChange(nextDateRangeOnDayPress('range', value, day.id))}
                      style={styles.cell}>
                      {selected && start !== end && (
                        <View pointerEvents="none" style={[
                          styles.band, { height: diameter },
                          day.id === start && { left: '50%' },
                          day.id === end && { right: '50%' },
                          (column === 0 || day.number === 1) && day.id !== start && styles.roundLeft,
                          (column === 6 || !week[column + 1]) && day.id !== end && styles.roundRight,
                        ]} />
                      )}
                      <View style={[styles.circle, { width: diameter, height: diameter }, endpoint && styles.endpoint]}>
                        <Text style={[styles.number, day.id < today && !selected && styles.past, endpoint && styles.inverse]}>
                          {day.number}
                        </Text>
                        {day.id === today && !selected && <View style={styles.today} />}
                      </View>
                    </Pressable>
                  );
                })}
              </View>
            ))}
          </View>
        ))}
      </ScrollView>
    </View>
  );
});

const styles = StyleSheet.create({
  week: { flexDirection: 'row' },
  weekday: { ...typography.caption, color: colors.brand.textSecondary, flex: 1, textAlign: 'center', paddingVertical: 5 },
  month: { paddingBottom: 14 },
  monthTitle: { ...typography.h6, color: colors.brand.ink, paddingVertical: 9, paddingLeft: 6 },
  cell: { flex: 1, height: 44, alignItems: 'center', justifyContent: 'center' },
  band: { position: 'absolute', left: 0, right: 0, backgroundColor: colors.brand.surfaceMuted },
  roundLeft: { borderTopLeftRadius: 22, borderBottomLeftRadius: 22 },
  roundRight: { borderTopRightRadius: 22, borderBottomRightRadius: 22 },
  circle: { borderRadius: 22, alignItems: 'center', justifyContent: 'center' },
  endpoint: { backgroundColor: colors.brand.ink },
  number: { ...typography.h6, color: colors.brand.ink, fontSize: 15 },
  inverse: { color: colors.brand.surface },
  past: { color: colors.brand.textSecondary },
  today: { position: 'absolute', bottom: 1, width: 4, height: 4, borderRadius: 2, backgroundColor: colors.brand.secondary },
});
