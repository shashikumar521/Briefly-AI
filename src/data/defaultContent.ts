import type { DocumentAnalysis, Perspective, SummaryLength } from '../types/workspace';

export const SAMPLE_ARTICLE =
  'Recent advances in distributed solar microgrids have enabled rural municipalities to reduce transmission losses by up to 34% while improving grid resilience during severe weather events. Unlike centralized power plants that rely on long-distance high-voltage lines, community microgrids pair rooftop photovoltaic arrays with localized battery storage and automated load-balancing software. Researchers at the Energy Systems Institute analyzed 42 regional deployments over three years and found that upfront installation costs were offset within 4.5 years through lower peak-demand tariffs and reduced outage downtime. Policymakers are now updating interconnection standards to accelerate permitting for shared neighborhood energy systems.';

export const PERSPECTIVE_PREFIX: Record<Perspective, string> = {
  student: 'Study Focus: ',
  researcher: 'Empirical Finding: ',
  professional: '',
};

export const PERSPECTIVE_LABEL: Record<Perspective, string> = {
  student: 'Student',
  researcher: 'Researcher',
  professional: 'Professional',
};

export const DEFAULT_SUMMARIES: Record<SummaryLength, { meta: string; paragraphs: string[] }> = {
  short: {
    meta: '81% shorter',
    paragraphs: [
      'Distributed solar microgrids cut transmission losses by up to 34% and strengthen outage resilience by pairing local rooftop solar with battery storage. Across 42 deployments, lower peak tariffs offset installation costs within 4.5 years.',
    ],
  },
  medium: {
    meta: '68% shorter',
    paragraphs: [
      'Distributed solar microgrids help rural municipalities reduce transmission losses by up to 34% and stay resilient during severe weather by keeping generation and battery storage close to end users.',
      'A three-year study of 42 deployments showed that automated load-balancing and lower peak-demand tariffs offset upfront costs within 4.5 years, prompting policymakers to streamline permitting.',
    ],
  },
  detailed: {
    meta: '52% shorter',
    paragraphs: [
      'Distributed solar microgrids are emerging as a resilient alternative to centralized power plants, reducing long-distance transmission losses by up to 34% during extreme weather.',
      'Key findings from a three-year Energy Systems Institute study of 42 regional deployments include:',
      '• Architecture: Combines rooftop photovoltaic arrays, local battery storage, and automated load-balancing software.',
      '• Economics: Upfront installation costs are typically recovered within 4.5 years through lower peak-demand tariffs and fewer outages.',
      '• Policy Outlook: Regulators are updating interconnection standards to speed up neighborhood microgrid permitting.',
    ],
  },
};

export const DEFAULT_ANALYSIS: DocumentAnalysis = {
  sourceText: SAMPLE_ARTICLE,
  topics: ['Solar Microgrids', 'Grid Resilience', 'Energy Policy'],
  insights: [
    {
      id: 1,
      category: 'Key Finding',
      summary:
        'Distributed solar microgrids enabled rural municipalities to reduce transmission losses by up to 34% while improving grid resilience during severe weather events.',
      exactQuote:
        'Recent advances in distributed solar microgrids have enabled rural municipalities to reduce transmission losses by up to 34% while improving grid resilience during severe weather events.',
      hasEvidence: true,
    },
    {
      id: 2,
      category: 'Important Fact',
      summary:
        'Across 42 regional deployments analyzed over three years, upfront installation costs were offset within 4.5 years through lower peak-demand tariffs and reduced outage downtime.',
      exactQuote:
        'Researchers at the Energy Systems Institute analyzed 42 regional deployments over three years and found that upfront installation costs were offset within 4.5 years through lower peak-demand tariffs and reduced outage downtime.',
      hasEvidence: true,
    },
    {
      id: 3,
      category: 'Inferred Recommendation',
      summary:
        'AI-inferred: Consider pairing rooftop photovoltaic arrays with localized battery storage and automated load-balancing software where long-distance high-voltage lines pose loss or weather-resilience challenges.',
      exactQuote:
        'Unlike centralized power plants that rely on long-distance high-voltage lines, community microgrids pair rooftop photovoltaic arrays with localized battery storage and automated load-balancing software.',
      hasEvidence: true,
    },
    {
      id: 4,
      category: 'Important Fact',
      summary:
        'Policymakers are updating interconnection standards to accelerate permitting for shared neighborhood energy systems.',
      exactQuote:
        'Policymakers are now updating interconnection standards to accelerate permitting for shared neighborhood energy systems.',
      hasEvidence: true,
    },
  ],
  actions: {
    tasks: [
      'AI-inferred: Review updated interconnection standards when planning permitting for shared neighborhood energy systems.',
      'AI-inferred: Model the 4.5-year upfront cost recovery timeline against lower peak-demand tariffs and reduced outage downtime.',
    ],
    decisions: [],
    recommendations: [
      'AI-inferred: Pair rooftop photovoltaic arrays with localized battery storage and automated load-balancing software in rural municipalities seeking lower transmission losses and severe-weather resilience.',
      'AI-inferred: Evaluate shared neighborhood energy system configurations as policymakers update interconnection standards to accelerate permitting.',
    ],
  },
  grounding: {
    supportedFacts: [
      {
        statement:
          'Distributed solar microgrids have enabled rural municipalities to cut transmission losses by up to 34% while improving severe-weather grid resilience.',
        exactQuote:
          'Recent advances in distributed solar microgrids have enabled rural municipalities to reduce transmission losses by up to 34% while improving grid resilience during severe weather events.',
        hasEvidence: true,
      },
      {
        statement:
          'Community microgrids pair rooftop photovoltaic arrays with localized battery storage and automated load-balancing software.',
        exactQuote:
          'Unlike centralized power plants that rely on long-distance high-voltage lines, community microgrids pair rooftop photovoltaic arrays with localized battery storage and automated load-balancing software.',
        hasEvidence: true,
      },
      {
        statement:
          'An Energy Systems Institute analysis of 42 regional deployments over three years found upfront installation costs were offset within 4.5 years through lower peak-demand tariffs and reduced outage downtime.',
        exactQuote:
          'Researchers at the Energy Systems Institute analyzed 42 regional deployments over three years and found that upfront installation costs were offset within 4.5 years through lower peak-demand tariffs and reduced outage downtime.',
        hasEvidence: true,
      },
    ],
    interpretations: [
      'Because community microgrids combine rooftop solar, localized battery storage, and automated load balancing without relying on long-distance lines, rural municipalities facing severe weather may evaluate similar architectures.',
      'Ongoing updates to interconnection standards may shorten approval timelines for shared neighborhood projects, though specific jurisdiction rules are not detailed.',
    ],
    informationGaps: [
      'Total upfront capital cost per deployment, battery chemistry, and maintenance or replacement expenses are not stated in the source.',
      'Geographic distribution, utility tariff structures, and whether cost recovery varied across the 42 deployments are not established.',
    ],
  },
  study: {
    notes: {
      leftTitle: 'Core Concepts',
      leftItems: [
        {
          term: 'Distributed Solar Microgrids',
          detail:
            'Local energy networks combining rooftop solar PV, battery storage, and automated load-balancing.',
        },
        {
          term: 'Efficiency Gain',
          detail:
            'Reduces long-distance transmission losses by up to 34% compared to centralized high-voltage grids.',
        },
      ],
      rightTitle: 'Evidence & Economics',
      rightItems: [
        {
          term: 'Payback Period',
          detail: '4.5 years across 42 regional deployments studied over 3 years.',
        },
        {
          term: 'Value Drivers',
          detail:
            'Lower peak-demand tariffs, reduced outage downtime, and streamlined interconnection permitting.',
        },
      ],
    },
    flashcards: [
      {
        q: 'By how much do distributed solar microgrids reduce transmission losses?',
        a: 'Up to 34% compared to centralized high-voltage power lines.',
      },
      {
        q: 'How many regional deployments were analyzed by the Energy Systems Institute?',
        a: '42 regional deployments studied over a three-year period.',
      },
      {
        q: 'What is the typical payback period for upfront microgrid installation costs?',
        a: 'Within 4.5 years via lower peak-demand tariffs and reduced outage downtime.',
      },
    ],
    quiz: [
      {
        q: 'How long did it take for the 42 regional microgrid deployments to offset their upfront installation costs?',
        options: ['1.5 years', '4.5 years', '8.0 years', '12.0 years'],
        correct: 1,
        explanation:
          'The Energy Systems Institute found that lower peak-demand tariffs and reduced outage downtime offset upfront costs within 4.5 years.',
      },
      {
        q: 'What are policymakers updating to accelerate shared neighborhood energy systems?',
        options: [
          'Interconnection standards',
          'Coal transport tariffs',
          'Import quotas',
          'Residential property taxes',
        ],
        correct: 0,
        explanation:
          'Policymakers are updating interconnection standards to streamline permitting for neighborhood microgrids.',
      },
    ],
  },
};
