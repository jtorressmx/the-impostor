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
      | 'safe'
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
      | 'paused'
      | 'ready'
      | 'debate'
      | 'vote'
      | 'poll'
      | 'podium'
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
   artwork: 'portada' | 'turno' | 'civiles_ganan' | 'impostores_ganan' | null;
};
