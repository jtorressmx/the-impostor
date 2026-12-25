export type PublicPlayer = {
   name: string;
   detail?: string;
   status:
      | 'playing'
      | 'selected'
      | 'out'
      | 'absent'
      | 'ready'
      | 'waiting'
      | 'turn'
      | 'impostor'
      | 'civil';
};

export type PublicScreen = {
   phase:
      | 'lobby'
      | 'ranking'
      | 'packages'
      | 'reveal'
      | 'absence'
      | 'ready'
      | 'debate'
      | 'vote'
      | 'poll'
      | 'countdown'
      | 'expulsion'
      | 'result';
   round: string;
   title: string;
   subtitle: string;
   players: PublicPlayer[];
   standings: { name: string; points: number }[];
   settings: { label: string; value: string }[];
   packages: string[];
   until: number | null;
   artwork: 'portada' | 'civiles_ganan' | 'impostores_ganan' | null;
};
