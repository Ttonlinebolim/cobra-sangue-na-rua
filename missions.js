const MISSIONS = (() => {
  const W = (i, j) => ({ x: CITY.roadCenter(i), y: CITY.roadCenter(j) });
  const P = (x, y) => ({ x, y });

  function gangSpawns(cx, cy, count, opts = {}) {
    const out = [];
    const looks = opts.looks || ['lobo', 'lobo2', 'lobo3'];
    const weapons = opts.weapons || ['pistol', 'smg', 'shotgun'];
    for (let i = 0; i < count; i++) {
      const a = (i / count) * Math.PI * 2 + 0.3;
      const d = opts.dist || 150;
      out.push({
        x: cx + Math.cos(a) * d,
        y: cy + Math.sin(a) * d,
        look: looks[i % looks.length],
        weapon: weapons[i % weapons.length],
        hp: opts.hp || 60,
        faction: opts.faction || 'lobo',
        name: opts.name || null
      });
    }
    return out;
  }

  return [
    {
      id: 1,
      title: 'SANGRUE NO BECO',
      subtitle: 'Baixa Manhattan • 23:40',
      reward: 1200,
      intro: [
        { who: 'MARCO', look: 'marco', text: 'Chegou, Cobra? Boa. A Baixa tá nas mãos dos Lobo e eles tão fechando nosso beco.' },
        { who: 'VITO', look: 'player', text: 'Então a gente limpa a esquina e o território volta pra nós.' },
        { who: 'MARCO', look: 'marco', text: 'Quatro capangas tão guardando o beco. Sem piedade. Mostra pra eles quem manda aqui.' }
      ],
      phases: [
        { type: 'goto', target: P(1942, 2812), radius: 62, objective: 'Encontre Marco no Beco', marker: 'marco' },
        {
          type: 'kill', count: 4, objective: 'Elimine os capangas dos Lobo',
          spawns: gangSpawns(1942, 2812, 4, { dist: 210, weapons: ['pistol','smg','pistol','shotgun'] })
        }
      ],
      outro: [
        { who: 'MARCO', look: 'marco', text: 'Limpo. Mas os Lobo levaram nosso malote pro Distrito Financeiro...' },
        { who: 'MARCO', look: 'marco', text: 'Recupera ele antes que a polícia feche a área. E toma cuidado: essa cidade tem olhos.' }
      ]
    },
    {
      id: 2,
      title: 'MALOTE NO FINANCEIRO',
      subtitle: 'Wall Street • 01:15',
      reward: 2200,
      intro: [
        { who: 'MARCO', look: 'marco', text: 'O malote tá no Distrito Financeiro, com uma escolta pesada.' },
        { who: 'VITO', look: 'player', text: 'Se a polícia aparecer, a gente corre. Se não... ninguém sai inteiro.' }
      ],
      phases: [
        { type: 'goto', target: W(6, 3), radius: 65, objective: 'Vá ao Distrito Financeiro', marker: 'waypoint' },
        {
          type: 'kill', count: 6, objective: 'Neutralize a escolta dos Lobo', wantedOnStart: 2,
          spawns: gangSpawns(W(6, 3).x, W(6, 3).y, 6, { dist: 220, weapons: ['pistol','smg','rifle','smg','shotgun','pistol'], hp: 65 })
        },
        { type: 'pickup', target: W(6, 3), radius: 55, objective: 'Pegue o malote', marker: 'briefcase', giveWeapon: 'smg' },
        { type: 'goto', target: W(3, 6), radius: 70, objective: 'Escape para a Garagem do Sul', marker: 'safehouse', wantedSet: 2 }
      ],
      outro: [
        { who: 'MARCO', look: 'marco', text: 'Malote na mão... mas espera. Esse código só abre com a minha chave.' },
        { who: 'MARCO', look: 'marco', text: 'Alguém dentro da nossa equipe vendeu a senha pro Luciano. Eu... eu sei quem é.' },
        { who: 'MARCO', look: 'marco', text: 'Se eu não voltar, vai direto no Lobo Club. Não confia em ninguém, Cobra...' }
      ]
    },
    {
      id: 3,
      title: 'A TRAIÇÃO',
      subtitle: 'Lobo Club • 02:50',
      reward: 3200,
      intro: [
        { who: 'VITO', look: 'player', text: 'Marco não atende. Nunca falhou comigo antes.' },
        { who: 'RADIO', look: 'lobo', text: 'O velho já não serve, Cobra. Vem buscar resposta no Lobo Club... se tiver coragem.' }
      ],
      phases: [
        { type: 'goto', target: W(2, 3), radius: 68, objective: 'Vá ao Lobo Club', marker: 'waypoint' },
        {
          type: 'kill', count: 9, objective: 'Destrua o Lobo Club', wantedOnStart: 3,
          spawns: gangSpawns(W(2, 3).x, W(2, 3).y, 8, {
            dist: 200, weapons: ['smg','shotgun','rifle','pistol','smg','rifle','shotgun','smg'], hp: 72
          }).concat([{
            x: W(2, 3).x + 40, y: W(2, 3).y - 60,
            look: 'vira', weapon: 'shotgun', hp: 180, faction: 'lobo', name: 'VIRA-LATA', isBoss: true
          }])
        }
      ],
      outro: [
        { who: 'VIRA-LATA', look: 'vira', text: 'Acha que o Marco morreu por acaso? O DON LUCIANO deu a ordem... e ele pagou pra ele.' },
        { who: 'VITO', look: 'player', text: 'Luciano. Então é assim que a cidade vai cair.' },
        { who: 'VITO', look: 'player', text: 'Pego um carro, atravesso a cidade e vou até a torre dele. Um por um.' }
      ]
    },
    {
      id: 4,
      title: 'FUGA DE ALTO RISCO',
      subtitle: 'Avenida principal • 03:30',
      reward: 4200,
      intro: [
        { who: 'VITO', look: 'player', text: 'A polícia tá em cada esquina e os Lobo tão na minha cola.' },
        { who: 'VITO', look: 'player', text: 'Pego um carro na garagem, corto a cidade e chego às docas pra pegar o comboio do Luciano.' }
      ],
      phases: [
        { type: 'enterCar', target: P(1629, 2773), radius: 120, objective: 'Entre em um carro', marker: 'car' },
        {
          type: 'checkpoints',
          wantedSet: 4,
          checkpoints: [W(5, 6), W(6, 5), W(7, 5), W(7, 6)],
          objective: 'Atravesse os checkpoints',
          spawnPursuers: true
        }
      ],
      outro: [
        { who: 'VITO', look: 'player', text: 'Cheguei às docas. O comboio tá aqui e a torre do Luciano fica logo ali.' },
        { who: 'VITO', look: 'player', text: 'Hora de acabar com isso de uma vez.' }
      ]
    },
    {
      id: 5,
      title: 'A CÚPULA',
      subtitle: 'Torre Luciano • 04:10',
      reward: 10000,
      intro: [
        { who: 'LUCIANO', look: 'luciano', text: 'Você é só um rato de rua, Cobra. Veio até minha torre? Vou te dar o mesmo fim do Marco.' },
        { who: 'VITO', look: 'player', text: 'O Marco merecia melhor. E você vai pagar por cada bala.' }
      ],
      phases: [
        { type: 'goto', target: W(6, 1), radius: 70, objective: 'Vá à Torre Luciano', marker: 'waypoint' },
        {
          type: 'kill', count: 6, objective: 'Rompa a primeira linha de defesa', wantedSet: 4,
          spawns: gangSpawns(W(6, 1).x, W(6, 1).y, 6, {
            dist: 190, looks: ['swat','lobo3','swat','lobo2','swat','lobo'],
            weapons: ['rifle','smg','shotgun','rifle','smg','rifle'], hp: 90, faction: 'lobo'
          })
        },
        {
          type: 'kill', count: 7, objective: 'Elimine Dom Luciano e sua guarda',
          spawns: gangSpawns(W(6, 1).x, W(6, 1).y, 6, {
            dist: 210, looks: ['swat','swat','lobo3','swat','lobo2','swat'],
            weapons: ['rifle','smg','rifle','shotgun','smg','rifle'], hp: 100, faction: 'lobo'
          }).concat([{
            x: W(6, 1).x, y: W(6, 1).y - 90,
            look: 'luciano', weapon: 'lmg', hp: 340, faction: 'lobo', name: 'DOM LUCIANO', isBoss: true
          }])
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
})();
