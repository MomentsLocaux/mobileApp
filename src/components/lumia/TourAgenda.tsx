import { TourTap } from './TourTap';
import React, { useEffect, useState } from 'react';
import { Animated, StyleSheet, Text, View } from 'react-native';
import { Flag, MessageCircle } from 'lucide-react-native';
import { features } from '@/config/features';
import { BackIcon } from '@/components/ui/ActionIcons';
import { MemberIdentity, memberStyles as member } from '@/components/profile/MemberIdentity';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { AgendaMonthGrid, CalendarToggle } from '@/components/agenda/AgendaMonthGrid';
import { AgendaWeekStrip } from '@/components/agenda/AgendaWeekStrip';
import { MomentSections, NextMoment } from '@/components/agenda/AgendaMoments';
import { FollowedMemberRow } from '@/components/agenda/FollowedMemberRow';
import { NoHiddenMoments, RestoreAction } from '@/components/agenda/HiddenMoments';
import { HUB_TABS, type HubTab } from '@/components/agenda/sections';
import { EventPhotoActions } from '@/components/events/EventPhotoActions';
import { DiscoveryEventCard } from '@/components/search/DiscoveryEventCard';
import { SlidingSegmentedControl } from '@/components/ui/SlidingSegmentedControl';
import { encodePresetAvatarUrl } from '@/constants/avatar-presets';
import { colors, spacing } from '@/constants/theme';
import type { LumiaTourStepId } from '@/constants/lumiaTour';
import type { EventWithCreator } from '@/types/database';
import { buildMonthGrid, buildPersonalAgenda, buildWeekDays, toLocalDateKey } from '@/utils/agenda';

export const agendaTabs: Partial<Record<LumiaTourStepId, HubTab>> = {
  agendaMoments: 'moments',
  agendaCalendar: 'agenda',
  agendaFollowing: 'following',
  favorites: 'hidden',
};

const noop = () => {};
const members = [
  { display_name: 'Léa', city: 'Fontoy', avatar_url: encodePresetAvatarUrl('sauge') },
  { display_name: 'Hugo', city: 'Thionville', avatar_url: encodePresetAvatarUrl('romarin') },
  { display_name: 'Lou', city: 'Metz', avatar_url: encodePresetAvatarUrl('menthe') },
];

type Motion = { clock: Animated.Value; still: boolean };

function Calendar({ now, date, clock, still }: Motion & { now: Date; date: Date }) {
  const [expanded, setExpanded] = useState(still);
  useEffect(() => {
    if (still) return;
    const timer = setTimeout(() => setExpanded(true), 1700);
    return () => clearTimeout(timer);
  }, [still]);
  const markedKeys = new Set([toLocalDateKey(date)]);
  return (
    <GestureHandlerRootView style={styles.calendar}>
      {expanded ? (
        <AgendaMonthGrid month={date} days={buildMonthGrid(date)} today={now} markedKeys={markedKeys}
          rangeStart={date} rangeEnd={null} onSelect={noop} onShiftMonth={noop} />
      ) : (
        <AgendaWeekStrip days={buildWeekDays(date)} selected={date} today={now} markedKeys={markedKeys}
          onSelect={noop} onShiftWeek={noop} />
      )}
      <View>
        <CalendarToggle calendarExpanded={expanded} onPress={noop} />
        {!expanded && <TourTap clock={clock} start={1010} />}
      </View>
    </GestureHandlerRootView>
  );
}

function Hidden({ clock, still, event }: Motion & { event: EventWithCreator }) {
  const [restored, setRestored] = useState(false);
  useEffect(() => {
    if (still) return;
    const timer = setTimeout(() => setRestored(true), 3420);
    return () => clearTimeout(timer);
  }, [still]);
  if (restored) return <NoHiddenMoments />;
  return (
    <Animated.View style={{ opacity: clock.interpolate({
      inputRange: [3100, 3420], outputRange: [1, 0], extrapolate: 'clamp',
    }) }}>
      <DiscoveryEventCard event={event} agendaStatus="Masqué" onOpen={noop}
        action={<View>
          <RestoreAction onPress={noop} />
          {!still && <TourTap clock={clock} start={2300} />}
        </View>} />
    </Animated.View>
  );
}

export function TourAgenda({ tab, clock, still, liked, hidden }: Motion & {
  tab: HubTab;
  liked: EventWithCreator;
  hidden: EventWithCreator;
}) {
  const [now] = useState(() => new Date());
  const index = HUB_TABS.findIndex(item => item.value === tab);
  const reveal = clock.interpolate({
    inputRange: [300, 840], outputRange: [0, 1], extrapolate: 'clamp',
  });
  return (
    <View testID={'lumia-agenda-' + tab} style={styles.frame}>
      <View>
        <SlidingSegmentedControl options={HUB_TABS} compact value={tab} onChange={noop} />
        {!still && <View style={[styles.target, { left: `${(index + .5) * 100 / HUB_TABS.length}%` }]}>
          <TourTap clock={clock} start={0} />
        </View>}
      </View>
      <Animated.View style={[styles.content, { opacity: reveal, transform: [{ translateY: clock.interpolate({
        inputRange: [300, 840], outputRange: [18, 0], extrapolate: 'clamp',
      }) }] }]}>
        {tab === 'moments' && <>
          <MomentSections section="planned" groups={buildPersonalAgenda([liked], new Set(), now)} setSection={noop} />
          <NextMoment event={liked} now={now} onOpen={noop} onAlbum={noop} onCalendar={noop}
            photoActions={<EventPhotoActions event={liked} liked onShare={noop} onToggleHeart={noop} />} />
        </>}
        {tab === 'agenda' && <Calendar now={now} date={new Date(liked.starts_at)} clock={clock} still={still} />}
        {tab === 'following' && members.map((member, i) => (
          <View key={member.display_name}>
            <FollowedMemberRow member={member} onPress={noop} />
            {!still && !i && <View style={styles.avatarTarget}><TourTap clock={clock} start={1210} /></View>}
          </View>
        ))}
        {tab === 'hidden' && <Hidden event={hidden} clock={clock} still={still} />}
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  frame: { height: 508, gap: spacing.sm },
  content: { gap: spacing.sm },
  calendar: { height: 440 },
  target: { position: 'absolute', top: '50%' },
  avatarTarget: { position: 'absolute', left: 26, top: '50%' },
});

export function FollowedProfile() {
  const first = members[0];
  return <View style={member.header}>
    <View style={member.backButton}>
      <BackIcon size={20} color={colors.brand.text} />
      <Text style={member.backText}>Retour</Text>
    </View>
    <View style={member.coverFallback} />
    <MemberIdentity avatarUrl={first.avatar_url} name={first.display_name} city={first.city}>
      <View style={member.profileActions}>
        <View style={[member.followButton, member.followButtonActive]}>
          <Text style={[member.followText, member.followTextActive]}>Suivi</Text>
        </View>
        {features.socialPeers && <View style={member.messageButton}>
          <MessageCircle size={14} color={colors.brand.text} />
          <Text style={member.messageText}>Message</Text>
        </View>}
        <View style={member.reportButton}>
          <Flag size={14} color={colors.brand.textSecondary} />
          <Text style={member.reportText}>Signaler</Text>
        </View>
      </View>
    </MemberIdentity>
  </View>;
}
