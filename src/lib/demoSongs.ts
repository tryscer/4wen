import type { Song } from './types';

/** Made-up songs for the web demo. */
export const demoSongs: Song[] = [
  { id: 'demo-1', title: 'Paper Harbor', artist: 'The Low Lamps' },
  { id: 'demo-2', title: 'Kitchen Riot', artist: 'Dottie Vane' },
  { id: 'demo-3', title: 'Slow Elevator', artist: 'Marlo and Sons' },
  { id: 'demo-4', title: 'גשם על הפח', artist: 'להקת המרפסת' },
  { id: 'demo-5', title: 'Second Best Umbrella', artist: 'Ines Quill' },
  { id: 'demo-6', title: 'Left at the Lighthouse', artist: 'Night Ferry Choir' },
];

export const isDemoSong = (song: Song) => demoSongs.some((demo) => demo.id === song.id);
