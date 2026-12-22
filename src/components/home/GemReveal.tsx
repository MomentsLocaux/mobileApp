import { homeAction } from './home-action-styles';
import React, { useEffect, useRef, useState } from 'react';
import { Animated, Easing, Modal, Pressable, ScrollView, StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import Svg, { Circle, Defs, G, Path, RadialGradient, Stop } from 'react-native-svg';
import { Sparkles } from 'lucide-react-native';
import { DateIcon, LocationIcon } from '@/components/ui/ActionIcons';
import { EventCoverImage } from '@/components/events/EventCoverImage';
import { colors, typography } from '@/constants/theme';
import type { EventWithCreator } from '@/types/database';
import { getEventImageUrls, getEventLocationLabel } from '@/utils/event-card-display';
import { getEventCardDateStamp } from '@/utils/event-card-meta';
import { haptics } from '@/utils/haptics';
import { GemGift } from './GemGift';

const cream = '#FFFAE9';
const interpolate = (v: Animated.Value, inputRange: number[], outputRange: number[]) =>
  v.interpolate({ inputRange, outputRange, extrapolate: 'clamp' });

function Burst({ progress }: { progress: Animated.Value }) {
  return (
    <View pointerEvents="none" style={styles.center}>
      <Animated.View style={{
        opacity: interpolate(progress, [0,0.12,0.8,1], [0.35,1,0.68,0.35]),
        transform: [{scale:interpolate(progress,[0,0.22,1],[0.68,1.3,1])}],
      }}>
        <Svg width={520} height={520} viewBox="-260 -260 520 520">
          <Defs><RadialGradient id="gemAura" cx="50%" cy="50%" rx="50%" ry="50%">
            <Stop stopColor="#FFFDE1" /><Stop offset="0.32" stopColor="#FFCF45" stopOpacity={0.88} />
            <Stop offset="1" stopColor="#F4B91C" stopOpacity={0} />
          </RadialGradient></Defs>
          <Circle r={260} fill="url(#gemAura)" />
          {Array.from({ length: 16 }, (_, i) => <G key={i} rotation={22.5*i}>
            <Path d="M0 0L-17 -219Q0 -230 17 -219Z" fill="#FFF6A3" opacity={0.16} />
          </G>)}
        </Svg>
      </Animated.View>
      {Array.from({ length: 32 }, (_, i) => {
        const angle = i * 2.4;
        const x = Math.cos(angle) * (150 + i%5 * 36);
        const vy = -305 + Math.sin(angle) * 253;
        const fall = [0,0.2,0.4,0.6,0.8,1];
        const shade = ['#FECE44','#B9DF44','#FFF8C5','#7CB518','#FFDB70','#E63946'][i%6];
        return (
          <Animated.View key={i} style={[styles.particle, {
            opacity: interpolate(progress,[0,0.04,0.76,1],[0,1,1,0]),
            transform: [
              {translateX:interpolate(progress,[0,0.35,1],[0,x*0.8,x*1.35])},
              {translateY:interpolate(progress,fall,fall.map(t => 2*t*vy+930*t*t))},
              {rotate:progress.interpolate({inputRange:[0,1],outputRange:['0deg',i%2?'470deg':'-325deg']})},
            ],
          }]}>
            <Svg width={16} height={16}>
              <Path fill={shade} d={i%3 === 0 ? 'M8 0L10 6L16 8L10 10L8 16L6 10L0 8L6 6Z'
                : i%2 ? 'M1 14Q0 1 15 1Q15 16 1 14Z' : 'M4 1H10V13H4Z'} />
            </Svg>
          </Animated.View>
        );
      })}
    </View>
  );
}

type Props = {
  event: EventWithCreator | null;
  distanceLabel: string | null;
  onClose: () => void;
  onOpen: (event: EventWithCreator) => void;
};

function Prize({ event, distanceLabel, onOpen }: Omit<Props, 'event' | 'onClose'> & { event: EventWithCreator }) {
  const [failed, setFailed] = useState(false);
  const cover = getEventImageUrls(event)[0];
  const stamp = getEventCardDateStamp(event);
  const when = stamp.kind === 'time' ? [stamp.primary, stamp.secondary].filter(Boolean).join(' · ') : stamp.label;
  const place = [getEventLocationLabel(event), distanceLabel].filter(Boolean).join(' · ');
  return (
    <View style={styles.prize} accessibilityViewIsModal>
      <ScrollView bounces={false} contentContainerStyle={styles.content}>
        <View style={styles.row}><Sparkles size={19} color="#966200" /><Text style={styles.kicker}>Ta pépite du jour</Text></View>
        {cover && !failed ? <EventCoverImage uri={cover} variant="list" recyclingKey={event.id} style={styles.cover} onError={() => setFailed(true)} />
          : <View style={[styles.cover, styles.fallback]}><Sparkles size={56} color={colors.primary[800]} /></View>}
        <Text accessibilityRole="header" accessibilityLiveRegion="polite" style={styles.title}>{event.title}</Text>
        {when ? <View style={styles.row}><DateIcon size={18} color={colors.brand.text} /><Text style={styles.meta}>{when}</Text></View> : null}
        {place ? <View style={styles.row}><LocationIcon size={18} color={colors.brand.text} /><Text style={styles.meta}>{place}</Text></View> : null}
      </ScrollView>
      <Pressable style={({ pressed }) => [styles.cta, homeAction.raised, pressed && homeAction.pressed]} accessibilityRole="button" onPress={() => onOpen(event)}>
        <Text style={styles.action}>Découvrir ma pépite</Text>
      </Pressable>
    </View>
  );
}

export function GemReveal({ event, distanceLabel, onClose, onOpen, reduced }: Props & { reduced: boolean }) {
  const { width, height } = useWindowDimensions();
  const intro = useRef(new Animated.Value(0)).current;
  const progress = useRef(new Animated.Value(0)).current;
  const [ready, setReady] = useState(false);
  const [skip, setSkip] = useState(reduced);
  const [done, setDone] = useState(false);
  const immediate = reduced || skip;
  const size = Math.min(244, width*0.62, height*0.42);
  const hasEvent = Boolean(event);
  useEffect(() => { if (reduced) setSkip(true); }, [reduced]);

  useEffect(() => {
    if (immediate) return;
    const animation = Animated.timing(intro, { toValue: 1, duration: 1130, easing: Easing.linear, useNativeDriver: true });
    animation.start(({ finished }) => { if (finished) setReady(true); });
    return () => animation.stop();
  }, [immediate, intro]);

  useEffect(() => {
    if (!hasEvent) return;
    if (immediate) {
      progress.setValue(1);
      setDone(true);
      return;
    }
    if (!ready) return;
    haptics.medium();
    const animation = Animated.timing(progress, { toValue: 1, duration: 1720, easing: Easing.linear, useNativeDriver: true });
    const timer = setTimeout(() => haptics.success(), 810);
    animation.start(({ finished }) => { if (finished) setDone(true); });
    return () => { clearTimeout(timer); animation.stop(); };
  }, [hasEvent, immediate, progress, ready]);

  return (
    <Modal transparent visible animationType={reduced ? 'none' : 'fade'} onRequestClose={onClose}>
      <View style={styles.screen} onAccessibilityEscape={onClose}>
        {!immediate && <Burst progress={progress} />}
        {!done && !immediate && <Animated.View style={{
          width:size, height:size, opacity:interpolate(progress,[0,0.28,0.53],[1,1,0]),
          transform:[
            {scale:interpolate(intro,[0,0.22,0.34,0.5,0.94,1],[0.4,1.1,0.96,1,1.1,1.02])},
            {rotate:intro.interpolate({inputRange:[0,0.36,0.46,0.55,0.63,0.7,0.76,0.82,0.87,0.92,0.96,1],
              outputRange:['-6deg','0deg','-3deg','3deg','-4deg','4deg','-5deg','5deg','-6deg','6deg','-5deg','0deg']})},
            {translateY:interpolate(progress,[0,0.08,0.55],[0,12,164])},
          ],
        }}><GemGift progress={progress} /></Animated.View>}
        {event && <Animated.View pointerEvents={done ? 'auto' : 'none'} accessibilityElementsHidden={!done}
          importantForAccessibility={done ? 'auto' : 'no-hide-descendants'} style={[styles.result,{
            opacity:interpolate(progress,[0.17,0.34],[0,1]),
            transform:[
              {translateY:interpolate(progress,[0.17,0.48,0.62,0.76],[50,-22,5,0])},
              {scale:interpolate(progress,[0.17,0.52,0.66,0.8],[0.08,1.045,0.99,1])},
              {rotate:progress.interpolate({inputRange:[0.17,0.52,0.76],outputRange:['-8deg','2deg','0deg'],extrapolate:'clamp'})},
            ],
          }]}>
          <Prize event={event} distanceLabel={distanceLabel} onOpen={item => { onClose(); onOpen(item); }} />
        </Animated.View>}
        {!done && !(ready && hasEvent) && <Text style={styles.wait} accessibilityLiveRegion="polite">
          {hasEvent || !ready && !immediate ? 'Ta pépite du jour' : 'Chargement de ta pépite…'}
        </Text>}
        <Pressable accessibilityRole="button" style={styles.dismiss} onPress={done || immediate ? onClose : () => setSkip(true)}>
          <Text style={styles.dismissLabel}>{done ? 'Retour à l’accueil' : immediate ? 'Fermer' : 'Passer l’animation'}</Text>
        </Pressable>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  screen: { flex:1, alignItems:'center', justifyContent:'center', backgroundColor:'rgba(12,40,31,0.92)' },
  center: { ...StyleSheet.absoluteFillObject, alignItems:'center', justifyContent:'center' },
  particle: { position:'absolute', width:16, height:16 },
  result: { ...StyleSheet.absoluteFillObject, paddingHorizontal:22, paddingTop:40, paddingBottom:100, alignItems:'center', justifyContent:'center' },
  prize: { maxHeight:'100%', width:'100%', maxWidth:358, padding:16, gap:16, backgroundColor:cream, borderRadius:28 },
  content: { gap:10 },
  row: { flexDirection:'row', alignItems:'center', gap:8 },
  kicker: { ...typography.subtitle, color:'#805400' },
  cover: { width:'100%', aspectRatio:1.55, borderRadius:18, backgroundColor:colors.brand.surfaceMuted },
  fallback: { alignItems:'center', justifyContent:'center' },
  title: { ...typography.h4, color:colors.brand.text },
  meta: { ...typography.bodySmall, color:colors.brand.text, flexShrink:1 },
  cta: { minHeight:48, backgroundColor:colors.brand.secondary, borderRadius:24, flexDirection:'row', alignItems:'center', justifyContent:'center', padding:10, gap:6 },
  action: { ...typography.label, color:colors.brand.onAccent, flexShrink:1 },
  dismiss: { position:'absolute', bottom:'5%', minHeight:48, paddingHorizontal:18, justifyContent:'center' },
  dismissLabel: { ...typography.label, color:cream },
  wait: { position:'absolute', top:'14%', ...typography.h4, color:cream },
});
