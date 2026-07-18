export type Feeling = '✦' | '♡' | '☻' | '☁';

export type MomentPost = {
  author: {
    displayName: string;
    initial: string;
    subtitle: string;
  };
  caption: string;
  feelingCount: number;
  id: string;
  location: string;
  music: string;
  title: string;
};
