import { Image } from 'expo-image';
import { router } from 'expo-router';
import { ActivityIndicator, Pressable, View } from 'react-native';

import { shortDate, timeHM } from '@/domain/dates';
import type { Draft } from '@/domain/types';
import { retryDraft } from '@/services/processor';
import { C, R } from '@/theme';
import { T } from './ui';

/** Photos waiting to become meals: analysing, ready to review, queued offline, or failed. */
export function DraftsList({ drafts, today }: { drafts: Draft[]; today: string }) {
  if (!drafts.length) return null;
  return (
    <View style={{ gap: 8 }} accessibilityLabel="Photos to review">
      {drafts.map((d) => {
        const when = d.day === today ? timeHM(d.createdAt) : `${shortDate(d.day)} · ${timeHM(d.createdAt)}`;
        const ready = d.status === 'ready';
        const failed = d.status === 'failed';
        const busy = d.status === 'analyzing';
        const title = ready ? d.result?.title ?? 'Meal ready' : busy ? 'Analysing your photo…' : failed ? 'Could not analyse' : 'Waiting to analyse';
        const body = ready ? `Ready to review · ${when}` : failed ? d.error ?? 'Tap to retry' : d.status === 'queued' && d.error ? `${d.error}` : `Snapped ${when}`;
        return (
          <Pressable
            key={d.id}
            accessibilityRole="button"
            accessibilityLabel={`${title}. ${body}`}
            onPress={() => (failed && d.error?.includes('Settings') ? router.push('/settings') : failed ? retryDraft(d.id) : router.push({ pathname: '/review/[id]', params: { id: d.id } }))}
            style={{ backgroundColor: failed ? '#FEF2F2' : C.warnBg, borderColor: failed ? C.dangerLine : C.warnLine, borderWidth: 1, borderRadius: R.row, padding: 10, flexDirection: 'row', alignItems: 'center', gap: 12 }}
          >
            <Image source={{ uri: d.photoUri }} style={{ width: 44, height: 44, borderRadius: 10, backgroundColor: C.line }} contentFit="cover" />
            <View style={{ flex: 1, gap: 2 }}>
              <T w="bold" size={14} numberOfLines={1}>
                {title}
              </T>
              <T size={12} color={failed ? C.danger : C.warnInk} numberOfLines={2}>
                {body}
              </T>
            </View>
            {busy ? (
              <ActivityIndicator color={C.carbs} />
            ) : (
              <View style={{ minHeight: 44, paddingHorizontal: 14, borderRadius: 12, backgroundColor: C.white, borderWidth: 1, borderColor: failed ? C.dangerLine : C.warnLine, justifyContent: 'center' }}>
                <T w="heavy" size={13} color={failed ? C.danger : C.warnInk}>
                  {failed && d.error?.includes('Settings') ? 'Settings' : failed ? 'Retry' : ready ? 'Review' : 'Open'}
                </T>
              </View>
            )}
          </Pressable>
        );
      })}
    </View>
  );
}
