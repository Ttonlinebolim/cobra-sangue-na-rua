export const DIFFICULTY = {
  tranquilo: { enemyDmg: 0.55, enemyAcc: 0.6, playerHp: 160, playerArmor: 70, label: 'Tranquila' },
  normal:    { enemyDmg: 0.85, enemyAcc: 0.85, playerHp: 140, playerArmor: 50, label: 'Normal' },
  dificil:   { enemyDmg: 1.2,  enemyAcc: 1.1,  playerHp: 120, playerArmor: 30, label: 'Difícil' }
};

export function getMissions(CITY) {
  const W = (i, j) => ({ x: CITY.roadCenter(i), z: CITY.roadCenter(j) });
  const P = (x, z) => ({ x, z });

  function spawns(cx, cz, count, opts = {}) {
    const out = [];
    const looks = opts.looks || ['lobo', 'lobo2', 'lobo3'];
    const weapons = opts.weapons || ['pistol', 'mp5'];
    const d = opts.dist || 14;
    for (let i = 0; i < count; i++) {
      const a = (i / count) * Math.PI * 2 + 0.4;
      out.push({
        x: cx + Math.cos(a) * d, z: cz + Math.sin(a) * d,
        look: looks[i % looks.length], weapon: weapons[i % weapons.length],
        hp: opts.hp || 55, faction: 'lobo', rate: opts.rate || 1.5, spread: opts.spread || 0.16
      });
    }
    return out;
  }

  return [
    {
      id: 1, title: 'SANGRUE NO BECO', subtitle: 'Baixa Manhattan • 23:40', reward: 1500,
      trigger: { ...W(4, 6), radius: 6, npcLook: 'marco', npcName: 'MARCO', label: 'Falar com Marco no Beco' },
      intro: [
        { who: 'MARCO', look: 'marco', text: 'Chegou, Cobra? Boa. A Baixa tá nas mãos dos Lobo e eles tão fechando nosso beco.' },
        { who: 'VITO', look: 'player', text: 'Então a gente limpa a esquina e o território volta pra nós.' },
        { who: 'MARCO', look: 'marco', text: 'São só três capangas guardando a entrada. Vai com calma, mira no peito e usa a cobertura dos carros.' }
      ],
      phases: [
        {
          type: 'kill', objective: 'Elimine os capangas dos Lobo', wanted: 0,
          spawns: spawns(W(4, 6).x, W(4, 6).z, 3, {
            dist: 16, hp: 42, weapons: ['pistol', 'pistol', 'mp5'], rate: 2.0, spread: 0.22
          }),
          dropArmor: true
        }
      ],
      outro: [
        { who: 'MARCO', look: 'marco', text: 'Limpo. E sem fazer bagunça demais, hein?' },
        { who: 'MARCO', look: 'marco', text: 'Os Lobo levaram nosso malote pro Distrito Financeiro. Vem me encontrar na Garagem do Sul quando estiver pronto.' }
      ]
    },
    {
      id: 2, title: 'MALOTE NO FINANCEIRO', subtitle: 'Wall Street • 01:15', reward: 2500,
      trigger: { ...W(3, 6), radius: 6.5, npcLook: 'marco', npcName: 'MARCO', label: 'Falar com Marco na Garagem' },
      intro: [
        { who: 'MARCO', look: 'marco', text: 'O malote tá no Distrito Financeiro com uma escolta de cinco homens.' },
        { who: 'VITO', look: 'player', text: 'Se a polícia aparecer, a gente sai de fininho.' },
        { who: 'MARCO', look: 'marco', text: 'Peguei uma MP5 pra você. Use as colunas dos prédios e não fica parado no meio da rua.' }
      ],
      phases: [
        { type: 'goto', target: W(6, 3), radius: 8, objective: 'Vá ao Distrito Financeiro', marker: 'waypoint' },
        {
          type: 'kill', objective: 'Neutralize a escolta dos Lobo', wanted: 1,
          spawns: spawns(W(6, 3).x, W(6, 3).z, 5, {
            dist: 18, hp: 52, weapons: ['pistol', 'mp5', 'shotgun', 'pistol', 'mp5'], rate: 1.65, spread: 0.18
          }),
          giveWeapon: 'mp5', dropArmor: true
        },
        { type: 'pickup', target: W(6, 3), radius: 7, objective: 'Pegue o malote', marker: 'briefcase' },
        { type: 'goto', target: W(3, 6), radius: 8, objective: 'Volte à Garagem do Sul', marker: 'safehouse' }
      ],
      outro: [
        { who: 'MARCO', look: 'marco', text: 'Malote na mão... mas tem algo errado. Esse código só abre com a minha chave.' },
        { who: 'MARCO', look: 'marco', text: 'Alguém vendeu a senha pro Don Luciano. Eu... eu sei quem é.' },
        { who: 'MARCO', look: 'marco', text: 'Se eu não voltar, vai direto no Lobo Club. Não confia em ninguém, Cobra.' }
      ]
    },
    {
      id: 3, title: 'A TRAIÇÃO', subtitle: 'Lobo Club • 02:50', reward: 3500,
      trigger: { ...W(2, 3), radius: 6.5, npcLook: 'lobo', npcName: 'CONTATO DO CLUBE', label: 'Entrar no Lobo Club' },
      intro: [
        { who: 'VITO', look: 'player', text: 'Marco não atende. Nunca falhou comigo antes.' },
        { who: 'RÁDIO', look: 'lobo', text: 'O velho já não serve, Cobra. Vem buscar resposta no Lobo Club... se tiver coragem.' }
      ],
      phases: [
        {
          type: 'kill', objective: 'Destrua o Lobo Club', wanted: 2,
          spawns: spawns(W(2, 3).x, W(2, 3).z, 6, {
            dist: 17, hp: 58, weapons: ['mp5', 'shotgun', 'ak47', 'pistol', 'mp5', 'shotgun'], rate: 1.4, spread: 0.15
          }).concat([{
            x: W(2, 3).x + 5, z: W(2, 3).z - 8, look: 'vira', weapon: 'shotgun',
            hp: 150, faction: 'lobo', rate: 1.3, spread: 0.17, name: 'VIRA-LATA', isBoss: true
          }]),
          giveWeapon: 'ak47', dropArmor: true
        }
      ],
      outro: [
        { who: 'VIRA-LATA', look: 'vira', text: 'Acha que o Marco morreu por acaso? O DON LUCIANO deu a ordem... e ele pagou pra ele.' },
        { who: 'VITO', look: 'player', text: 'Luciano. Então é assim que a cidade vai cair.' },
        { who: 'VITO', look: 'player', text: 'Pego um carro, corto a cidade e vou até a torre dele. Um por um.' }
      ]
    },
    {
      id: 4, title: 'FUGA DE ALTO RISCO', subtitle: 'Avenida principal • 03:30', reward: 4500,
      trigger: { ...W(3, 6), radius: 7, npcLook: 'player', npcName: 'VITO', label: 'Pegar o carro na Garagem' },
      intro: [
        { who: 'VITO', look: 'player', text: 'A polícia tá em cada esquina e os Lobo tão na minha cola.' },
        { who: 'VITO', look: 'player', text: 'Pego um carro, atravesso a cidade e chego às docas pra pegar o comboio do Luciano.' }
      ],
      phases: [
        { type: 'enterCar', target: P(198, 379), radius: 9, objective: 'Entre em um carro', marker: 'car' },
        {
          type: 'checkpoints', wanted: 3, objective: 'Atravesse os checkpoints',
          checkpoints: [W(5, 6), W(6, 5), W(7, 5), W(7, 6)],
          spawnPickups: true
        }
      ],
      outro: [
        { who: 'VITO', look: 'player', text: 'Cheguei às docas. O comboio tá aqui e a torre do Luciano fica logo ali.' },
        { who: 'VITO', look: 'player', text: 'Hora de acabar com isso de uma vez.' }
      ]
    },
    {
      id: 5, title: 'A CÚPULA', subtitle: 'Torre Luciano • 04:10', reward: 12000,
      trigger: { ...W(6, 1), radius: 7, npcLook: 'luciano', npcName: 'DOM LUCIANO', label: 'Enfrentar Dom Luciano' },
      intro: [
        { who: 'LUCIANO', look: 'luciano', text: 'Você é só um rato de rua, Cobra. Veio até minha torre? Vou te dar o mesmo fim do Marco.' },
        { who: 'VITO', look: 'player', text: 'O Marco merecia melhor. E você vai pagar por cada bala.' }
      ],
      phases: [
        {
          type: 'kill', objective: 'Rompa a primeira linha de defesa', wanted: 3,
          spawns: spawns(W(6, 1).x, W(6, 1).z, 6, {
            dist: 16, looks: ['swat', 'lobo3', 'swat', 'lobo2', 'swat', 'lobo'],
            weapons: ['m4', 'mp5', 'shotgun', 'm4', 'mp5', 'ak47'], hp: 75, rate: 1.25, spread: 0.13
          }),
          giveWeapon: 'm4', dropArmor: true
        },
        {
          type: 'kill', objective: 'Elimine Dom Luciano e sua guarda', wanted: 4,
          spawns: spawns(W(6, 1).x, W(6, 1).z, 5, {
            dist: 18, looks: ['swat', 'swat', 'lobo3', 'swat', 'lobo2'],
            weapons: ['m4', 'lmg', 'shotgun', 'ak47', 'mp5'], hp: 85, rate: 1.15, spread: 0.13
          }).concat([{
            x: W(6, 1).x + 4, z: W(6, 1).z - 12, look: 'luciano', weapon: 'lmg',
            hp: 260, faction: 'lobo', rate: 1.1, spread: 0.14, name: 'DOM LUCIANO', isBoss: true
          }]),
          dropArmor: true
        }
      ],
      outro: [
        { who: 'LUCIANO', look: 'luciano', text: 'A cidade... é minha... até o fim...' },
        { who: 'VITO', look: 'player', text: 'Acabou, Luciano. Baixa Manhattan agora é nossa. O Marco tá vingado.' },
        { who: 'VITO', look: 'player', text: 'E ninguém mais vai decidir quem vive nessa rua.' }
      ],
      ending: true
    }
  ];
}
