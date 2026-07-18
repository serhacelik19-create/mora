import { useEffect, useState } from 'react';

import type { Feeling, MomentPost } from './types';
import { getReaction, setReaction } from '../../services/api/moments';

type MomentInteraction = {
  feeling: Feeling;
  feelingCount: number;
  liked: boolean;
  toggleLike: () => void;
  selectFeeling: (feeling: Feeling) => void;
};

export function useMomentInteraction(post: MomentPost): MomentInteraction {
  const [liked, setLiked] = useState(false);
  const [feeling, setFeeling] = useState<Feeling>('✦');
  const [feelingCount, setFeelingCount] = useState(post.feelingCount);

  useEffect(() => {
    getReaction(post.id).then((saved) => {
      if (!saved) return;
      setLiked(true);
      if (saved === '✦' || saved === '♡' || saved === '☻' || saved === '☁') {
        setFeeling(saved);
      }
    }).catch((error) => console.error('Tepki yüklenemedi.', error));
  }, [post.id]);

  const toggleLike = () => {
    setLiked((wasLiked) => {
      setFeelingCount((count) => Math.max(0, count + (wasLiked ? -1 : 1)));
      setReaction(post.id, wasLiked ? null : '♡').catch((error) => console.error('Tepki kaydedilemedi.', error));
      return !wasLiked;
    });
  };

  const selectFeeling = (nextFeeling: Feeling) => {
    setFeeling((previousFeeling) => {
      if (previousFeeling !== nextFeeling) {
        setFeelingCount((count) => count + 1);
      }
      setLiked(true);
      setReaction(post.id, nextFeeling).catch((error) => console.error('Tepki kaydedilemedi.', error));
      return nextFeeling;
    });
  };

  return { liked, feeling, feelingCount, toggleLike, selectFeeling };
}
