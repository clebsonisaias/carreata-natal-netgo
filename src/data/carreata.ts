// Arquivo central de configuração da Carreata de Natal Netgo.
// Edite aqui datas, horários, coordenadas, paradas, atrações, dúvidas e contatos oficiais.

import {
  MACAIBA_KMZ_ROUTE,
  NATAL_KMZ_MUTED_SEGMENT,
  NATAL_KMZ_ROUTE,
} from './kmzRoutes'

export type CityId = 'natal' | 'macaiba' | 'sao-goncalo'

export type ScheduleStatus = 'past' | 'today' | 'tomorrow' | 'upcoming'

export type StopKind = 'Saída' | 'Passagem' | 'Parada para fotos'

export interface RouteStop {
  id: string
  order: number
  kind: StopKind
  name: string
  neighborhood: string
  time: string
  coords: [number, number]
  description: string
}

export interface CityRoute {
  id: CityId
  cityName: string
  shortName: string
  eventDate: string
  scheduleStatus: ScheduleStatus
  dateLabel: string
  shortDate: string
  timeWindow: string
  summary: string
  distanceLabel?: string
  stops: RouteStop[]
  routePath: [number, number][]
  mutedPath?: [number, number][]
}

export interface AttractionItem {
  id: string
  title: string
  description: string
  highlight: string
}

export interface FamilyTip {
  id: string
  highlight: string
  title: string
  detail: string
}

export interface FaqItem {
  id: string
  question: string
  answer: string
}

export interface GalleryPhoto {
  id: string
  src: string
  alt: string
  caption: string
  objectPosition: string
}

export interface SiteConfig {
  brandName: string
  campaignTitle: string
  editionYear: string
  hashtag: string
  heroHeadline: string
  heroDescription: string
  routeDisclaimer: string
  contactPhone: string
  contactInstagram: string
  cities: CityRoute[]
  galleryPhotos: GalleryPhoto[]
  featuredAttraction: {
    title: string
    lead: string
    details: string
  }
  attractions: AttractionItem[]
  familyTips: FamilyTip[]
  faqs: FaqItem[]
}

interface CityScheduleSpec {
  id: CityId
  eventDate: string
  weekdayShort: string
  dayMonthShort: string
  fullDateText: string
  completed?: boolean
}

const CITY_SCHEDULES: Record<CityId, CityScheduleSpec> = {
  natal: {
    id: 'natal',
    eventDate: '2026-12-09',
    weekdayShort: 'Quarta',
    dayMonthShort: '09 dez',
    fullDateText: '9 de dezembro de 2026',
    completed: true,
  },
  macaiba: {
    id: 'macaiba',
    eventDate: '2026-12-10',
    weekdayShort: 'Quinta',
    dayMonthShort: '10 dez',
    fullDateText: '10 de dezembro de 2026',
  },
  'sao-goncalo': {
    id: 'sao-goncalo',
    eventDate: '2026-12-11',
    weekdayShort: 'Sexta',
    dayMonthShort: '11 dez',
    fullDateText: '11 de dezembro de 2026',
  },
}

const ORDERED_CITY_IDS: CityId[] = ['natal', 'macaiba', 'sao-goncalo']

export function getBrazilDateIso(now: Date = new Date()): string {
  try {
    const formatted = new Intl.DateTimeFormat('en-CA', {
      timeZone: 'America/Fortaleza',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
    }).format(now)
    if (/^\d{4}-\d{2}-\d{2}$/.test(formatted)) {
      return formatted
    }
  } catch {
    // Fallback to fixed UTC-3 offset
  }
  return new Date(now.getTime() - 3 * 3600 * 1000).toISOString().slice(0, 10)
}

export function formatCitySchedule(
  spec: Omit<CityScheduleSpec, 'id'>,
  todayIso: string = getBrazilDateIso(),
): {
  eventDate: string
  scheduleStatus: ScheduleStatus
  shortDate: string
  dateLabel: string
} {
  if (spec.completed) {
    return {
      eventDate: spec.eventDate,
      scheduleStatus: 'past',
      shortDate: `Realizada · ${spec.dayMonthShort}`,
      dateLabel: `Realizada em ${spec.fullDateText}`,
    }
  }

  const diffDays = Math.round(
    (Date.parse(`${spec.eventDate}T12:00:00Z`) -
      Date.parse(`${todayIso}T12:00:00Z`)) /
      86_400_000,
  )

  if (diffDays === 0) {
    return {
      eventDate: spec.eventDate,
      scheduleStatus: 'today',
      shortDate: `Hoje, ${spec.dayMonthShort}`,
      dateLabel: `Hoje, ${spec.fullDateText}`,
    }
  }

  if (diffDays === 1) {
    return {
      eventDate: spec.eventDate,
      scheduleStatus: 'tomorrow',
      shortDate: `Amanhã, ${spec.dayMonthShort}`,
      dateLabel: `Amanhã, ${spec.fullDateText}`,
    }
  }

  if (diffDays > 1) {
    return {
      eventDate: spec.eventDate,
      scheduleStatus: 'upcoming',
      shortDate: `${spec.weekdayShort}, ${spec.dayMonthShort}`,
      dateLabel: `${spec.weekdayShort}, ${spec.fullDateText}`,
    }
  }

  return {
    eventDate: spec.eventDate,
    scheduleStatus: 'past',
    shortDate: `Realizada · ${spec.dayMonthShort}`,
    dateLabel: `Realizada em ${spec.fullDateText}`,
  }
}

export function getDefaultCityId(
  todayIso: string = getBrazilDateIso(),
): CityId {
  for (const id of ORDERED_CITY_IDS) {
    const city = CITY_SCHEDULES[id]
    if (!city.completed && city.eventDate === todayIso) {
      return id
    }
  }
  for (const id of ORDERED_CITY_IDS) {
    const city = CITY_SCHEDULES[id]
    if (!city.completed && city.eventDate > todayIso) {
      return id
    }
  }
  return 'sao-goncalo'
}

export const SITE_CONFIG: SiteConfig = {
  brandName: 'Netgo',
  campaignTitle: 'Carreata de Natal Netgo',
  editionYear: '2026',
  hashtag: '#CarreataDeNatalNetgo',
  heroHeadline: 'A luz do Natal na sua avenida',
  heroDescription:
    'Em dezembro, o comboio iluminado da Netgo percorre Natal, Macaíba e São Gonçalo do Amarante com música, Papai Noel, Mamãe Noel e paradas abertas para fotos em família.',
  routeDisclaimer:
    'Os horários são estimados e o trajeto pode sofrer ajustes em função do trânsito ou do clima.',
  contactPhone: '(84) 3190-2360',
  contactInstagram: '@netgobr',

  cities: [
    {
      id: 'natal',
      cityName: 'Natal',
      shortName: 'Natal',
      ...formatCitySchedule(CITY_SCHEDULES.natal),
      timeWindow: '19h00 às 21h30',
      summary:
        'Trajeto oficial do 1º dia (14,6 km) saindo das Quintas pelo Bom Pastor e Zona Oeste até a Rua Campina Grande.',
      distanceLabel: '14,6 km',
      stops: [
        {
          id: 'natal-1',
          order: 1,
          kind: 'Saída',
          name: 'Saída — Travessa Rio Norte',
          neighborhood: 'Quintas / Zona Oeste',
          time: '19h00',
          coords: [-5.805896, -35.237285],
          description:
            'Concentração e saída oficial do comboio iluminado da Netgo.',
        },
        {
          id: 'natal-2',
          order: 2,
          kind: 'Parada para fotos',
          name: 'Parada 10 min — Av. Lima e Silva',
          neighborhood: 'Bom Pastor / Zona Oeste',
          time: '19h35',
          coords: [-5.814283, -35.239329],
          description:
            'Parada especial de 10 minutos para fotos com Papai Noel e Mamãe Noel.',
        },
        {
          id: 'natal-3',
          order: 3,
          kind: 'Passagem',
          name: 'Av. Solange Nunes do Nascimento',
          neighborhood: 'Zona Oeste',
          time: '20h20',
          coords: [-5.836852, -35.244566],
          description:
            'Passagem iluminada pelo corredor da Zona Oeste rumo ao trecho final.',
        },
        {
          id: 'natal-4',
          order: 4,
          kind: 'Parada para fotos',
          name: 'Chegada — Rua Campina Grande',
          neighborhood: 'Zona Oeste',
          time: '21h05',
          coords: [-5.823086, -35.234849],
          description:
            'Encerramento do trajeto com parada aberta para fotos em família.',
        },
      ],
      routePath: NATAL_KMZ_ROUTE,
      mutedPath: NATAL_KMZ_MUTED_SEGMENT,
    },
    {
      id: 'macaiba',
      cityName: 'Macaíba',
      shortName: 'Macaíba',
      ...formatCitySchedule(CITY_SCHEDULES.macaiba),
      timeWindow: '19h00 às 21h15',
      summary:
        'Trajeto oficial completo em Macaíba (34,0 km), saindo de Auta de Souza e passando por Manoel Dias, Ferreiro Torto, Alfredo Mesquita, Campo da Santa Cruz e Campo da Mangueira até a Região Arvoredo.',
      distanceLabel: '34,0 km',
      stops: [
        {
          id: 'macaiba-1',
          order: 1,
          kind: 'Saída',
          name: 'Saída — Auta de Souza',
          neighborhood: 'Rua Antônio Lucas de Lima',
          time: '19h00',
          coords: [-5.860079, -35.343136],
          description:
            'Início oficial do trajeto iluminado no bairro Auta de Souza.',
        },
        {
          id: 'macaiba-2',
          order: 2,
          kind: 'Parada para fotos',
          name: 'Parada — Rua João Santiago de Oliveira',
          neighborhood: 'Auta de Souza',
          time: '19h05',
          coords: [-5.861337, -35.344874],
          description:
            'Parada especial no bairro Auta de Souza para encontro com o Papai Noel e fotos em família.',
        },
        {
          id: 'macaiba-3',
          order: 3,
          kind: 'Parada para fotos',
          name: 'Parada — Manoel Dias',
          neighborhood: 'Próx. à Assembleia de Deus · Cong. Manoel Dias',
          time: '19h40',
          coords: [-5.858461, -35.321385],
          description:
            'Parada especial no bairro Manoel Dias com música, Papai Noel e fotos em família.',
        },
        {
          id: 'macaiba-4',
          order: 4,
          kind: 'Passagem',
          name: 'Ferreiro Torto — Rua Luiz Carlos da Silva',
          neighborhood: 'Ferreiro Torto',
          time: '19h55',
          coords: [-5.859337, -35.332913],
          description:
            'Passagem pelo bairro Ferreiro Torto com música e luzes.',
        },
        {
          id: 'macaiba-5',
          order: 5,
          kind: 'Parada para fotos',
          name: 'Parada — Alfredo Mesquita',
          neighborhood: 'Rua Potengi · Alfredo Mesquita',
          time: '20h25',
          coords: [-5.85761, -35.357601],
          description:
            'Parada especial na Rua Potengi (Alfredo Mesquita) para fotos com o Papai Noel.',
        },
        {
          id: 'macaiba-6',
          order: 6,
          kind: 'Parada para fotos',
          name: 'Parada — Campo da Santa Cruz',
          neighborhood: 'Rua Vinte e Sete de Outubro · Campo da Santa Cruz',
          time: '20h40',
          coords: [-5.844313, -35.35368],
          description:
            'Parada especial no Campo da Santa Cruz com música, luzes e fotos em família.',
        },
        {
          id: 'macaiba-7',
          order: 7,
          kind: 'Parada para fotos',
          name: 'Parada — Campo da Mangueira',
          neighborhood: 'Travessa Marcos Antônio · Campo da Mangueira',
          time: '20h55',
          coords: [-5.849534, -35.362002],
          description:
            'Parada especial no Campo da Mangueira para encontro com o Papai Noel e fotos.',
        },
        {
          id: 'macaiba-8',
          order: 8,
          kind: 'Parada para fotos',
          name: 'Chegada — Região Arvoredo',
          neighborhood: 'Acesso Oeste',
          time: '21h15',
          coords: [-5.837896, -35.380493],
          description:
            'Encerramento do trajeto em Macaíba com parada aberta para fotos.',
        },
      ],
      routePath: MACAIBA_KMZ_ROUTE,
    },
    {
      id: 'sao-goncalo',
      cityName: 'São Gonçalo do Amarante',
      shortName: 'São Gonçalo',
      ...formatCitySchedule(CITY_SCHEDULES['sao-goncalo']),
      timeWindow: '19h00 às 21h30',
      summary: 'Ligando os conjuntos da região leste até a Praça da Matriz no Centro Histórico.',
      stops: [
        {
          id: 'sg-1',
          order: 1,
          kind: 'Saída',
          name: 'Jardim Lola',
          neighborhood: 'Região Leste',
          time: '19h00',
          coords: [-5.7768, -35.2566],
          description: 'Concentração e saída da carreata na entrada do bairro.',
        },
        {
          id: 'sg-2',
          order: 2,
          kind: 'Passagem',
          name: 'Conjunto Amarante',
          neighborhood: 'Amarante',
          time: '19h35',
          coords: [-5.7778, -35.2692],
          description: 'Desfile iluminado pela avenida principal do conjunto.',
        },
        {
          id: 'sg-3',
          order: 3,
          kind: 'Passagem',
          name: 'Golandim',
          neighborhood: 'Golandim',
          time: '20h05',
          coords: [-5.7745, -35.2835],
          description: 'Passagem festiva com iluminação especial rumo ao Centro Histórico.',
        },
        {
          id: 'sg-4',
          order: 4,
          kind: 'Parada para fotos',
          name: 'Praça Senador Dinarte Mariz',
          neighborhood: 'Centro Histórico (Igreja Matriz)',
          time: '20h45',
          coords: [-5.7935, -35.3288],
          description: 'Chegada festiva em frente à Igreja Matriz e parada aberta para fotos.',
        },
      ],
      routePath: [
        [-5.7768, -35.2566],
        [-5.7774, -35.263],
        [-5.7778, -35.2692],
        [-5.776, -35.2768],
        [-5.7745, -35.2835],
        [-5.782, -35.301],
        [-5.7885, -35.316],
        [-5.7935, -35.3288],
      ],
    },
  ],

  galleryPhotos: [
    {
      id: 'foto-casal-noel',
      src: '/photos/carreata-papai-mamae-noel.jpg',
      alt: 'Papai Noel e Mamãe Noel acenando na picape iluminada da Netgo',
      caption: 'Papai Noel e Mamãe Noel acenando no carro iluminado da Netgo',
      objectPosition: '50% 25%',
    },
    {
      id: 'foto-mamae-noel-crianca',
      src: '/photos/carreata-mamae-noel-crianca.jpg',
      alt: 'Mamãe Noel sorrindo com uma criança e lembrancinha de Natal Netgo',
      caption: 'Carinho, fotos e lembrancinhas de Natal para as crianças',
      objectPosition: '50% 22%',
    },
    {
      id: 'foto-familias-rua',
      src: '/photos/carreata-familias-foto.jpg',
      alt: 'Famílias reunidas na rua fotografando Papai Noel e Mamãe Noel no carro da Netgo',
      caption: 'Famílias reunidas na rua registrando a passagem da carreata',
      objectPosition: '50% 35%',
    },
  ],

  featuredAttraction: {
    title: 'O carro iluminado que leva a melhor internet da sua vida até a sua rua',
    lead: 'Mais do que 100% fibra óptica, a Netgo nasceu para estar perto das famílias da Grande Natal.',
    details:
      'Nosso comboio iluminado reúne Papai Noel, Mamãe Noel, luzes natalinas, música e lembrancinhas em uma noite pensada para encantar crianças e adultos na porta de casa.',
  },

  attractions: [
    {
      id: 'papai-noel',
      title: 'Papai Noel e Mamãe Noel no comboio',
      highlight: 'Presentes em todo o trajeto',
      description:
        'O casal natalino acena do veículo iluminado durante todo o percurso e posa para fotos com as crianças.',
    },
    {
      id: 'parada-fotos',
      title: 'Parada aberta para fotos',
      highlight: 'Praças finais de cada cidade',
      description:
        'Na última parada de Natal, Macaíba e São Gonçalo, os carros iluminados estacionam para fotos gratuitas em família.',
    },
    {
      id: 'trilha-luzes',
      title: 'Trilha sonora e luzes sincronizadas',
      highlight: 'Espetáculo noturno',
      description:
        'Clássicos natalinos em áudio limpo e iluminação cênica anunciam a chegada da carreata à sua rua.',
    },
  ],

  familyTips: [
    {
      id: 'tip-1',
      highlight: '15 min',
      title: 'Chegue 15 minutos antes',
      detail: 'Os horários no mapa são estimados. Estar no ponto com antecedência garante um bom lugar.',
    },
    {
      id: 'tip-2',
      highlight: 'Calçada',
      title: 'Acompanhe sempre da calçada',
      detail: 'Mantenha crianças e pets afastados da pista durante a passagem dos veículos iluminados.',
    },
    {
      id: 'tip-3',
      highlight: 'Chuva',
      title: 'Atenção ao clima e ao trânsito',
      detail: 'Em caso de chuva forte ou bloqueio viário, o horário ou trecho pode ser ajustado pela equipe.',
    },
    {
      id: 'tip-4',
      highlight: '#',
      title: 'Compartilhe seu registro',
      detail: 'Publique fotos e vídeos marcando @netgobr e a hashtag #CarreataDeNatalNetgo.',
    },
  ],

  faqs: [
    {
      id: 'faq-1',
      question: 'Preciso pagar ingresso ou fazer inscrição para assistir?',
      answer:
        'Não. A Carreata de Natal Netgo é totalmente gratuita e aberta ao público em todo o trajeto e nas paradas finais para fotos.',
    },
    {
      id: 'faq-2',
      question: 'Em quais locais dá para tirar foto com a carreata parada?',
      answer:
        'As paradas principais acontecem na Av. Lima e Silva e na chegada da Rua Campina Grande (Natal), em Auta de Souza, Manoel Dias, Alfredo Mesquita, Campo da Santa Cruz, Campo da Mangueira e Região Arvoredo (Macaíba) e na Praça Senador Dinarte Mariz (São Gonçalo do Amarante).',
    },
    {
      id: 'faq-3',
      question: 'Os horários das paradas intermediárias são exatos?',
      answer:
        'São horários estimados com base na velocidade média do comboio. O trânsito local pode adiantar ou atrasar a passagem em alguns minutos.',
    },
    {
      id: 'faq-4',
      question: 'O que acontece se chover no horário da carreata?',
      answer:
        'Chuvas leves não interrompem o desfile, mas em caso de chuva intensa que comprometa a segurança elétrica ou viária, a rota pode ser adiada ou ajustada.',
    },
    {
      id: 'faq-5',
      question: 'Haverá distribuição de brindes ou sorteio para clientes?',
      answer:
        'As ações promocionais e entregas da equipe de apoio acompanham as praças de chegada conforme disponibilidade local em cada noite.',
    },
  ],
}
