/**
 * The studies the exercise library may cite: each one checked against its
 * journal's or PubMed's record (authors, year, journal) before it went in.
 * The protocol's own (src/content/sources.ts, program.ts) are repeated here
 * in program.ts's words. Where an issue number couldn't be confirmed it's
 * left out rather than guessed. Add a study only after checking it the same
 * way; an exercise with no study behind it cites none.
 */
export interface Cite {
  /** As a card shows it: "Authors (year), Journal volume(issue)". */
  short: string;
  /** Where to read it. */
  href: string;
  /** What it found, in a sentence: what the library may claim from it. */
  finding: string;
}

export const CITES = {
  // ---------- already behind the protocol ----------
  schoenfeld2017: {
    short: 'Schoenfeld, Ogborn & Krieger (2017), J Sports Sci 35(11)',
    href: 'https://doi.org/10.1080/02640414.2016.1210197',
    finding: 'More weekly hard sets, more growth: a graded dose-response.',
  },
  trebs2010: {
    short: 'Trebs, Brandenburg & Pitney (2010), J Strength Cond Res 24',
    href: 'https://scholar.google.com/scholar?q=Trebs+Brandenburg+Pitney+2010+electromyography+chest+press+angles',
    finding: 'Clavicular (upper) pectoralis activity rose with bench incline, peaking near 44°.',
  },
  rodriguezRidao2020: {
    short: 'Rodríguez-Ridao et al. (2020), Int J Environ Res Public Health 17',
    href: 'https://www.ncbi.nlm.nih.gov/pmc/articles/PMC7579505/',
    finding: 'Upper pectoralis peaked near 30° incline, mid/lower pectoralis flat; anterior deltoid rose with steeper angles.',
  },
  maeo2022: {
    short: 'Maeo et al. (2022), Eur J Sport Sci 23(7)',
    href: 'https://pubmed.ncbi.nlm.nih.gov/35819335/',
    finding: 'Overhead elbow extension grew the triceps (long head especially) more than the same work with the arm at the side.',
  },
  andersen2014: {
    short: 'Andersen, Fimland, Wiik, Skoglund & Sæterbakken (2014), J Strength Cond Res 28(4)',
    href: 'https://www.researchgate.net/publication/261067362_Effects_of_Grip_Width_on_Muscle_Strength_and_Activation_in_the_Lat_Pull-Down',
    finding: 'Lat activation was similar across narrow, medium and wide pulldown grips.',
  },
  lusk2010: {
    short: 'Lusk, Hale & Russell (2010), J Strength Cond Res 24',
    href: 'https://pubmed.ncbi.nlm.nih.gov/20543740/',
    finding: 'A pronated pulldown grip activated the lats more than a supinated one, at either width.',
  },
  oliveira2009: {
    short: 'Oliveira et al. (2009), J Sports Sci Med 8(1)',
    href: 'https://pubmed.ncbi.nlm.nih.gov/24150552/',
    finding: 'Shoulder position changed biceps EMG across dumbbell curl variations, with the muscle working at different lengths.',
  },
  maeo2021: {
    short: 'Maeo et al. (2021), Med Sci Sports Exerc 53',
    href: 'https://doi.org/10.1249/MSS.0000000000002523',
    finding: 'Seated (hip-flexed) leg curls grew the hamstrings more than prone leg curls over 12 weeks.',
  },
  pedrosa2022: {
    short: 'Pedrosa et al. (2022), Eur J Sport Sci 22(8)',
    href: 'https://pubmed.ncbi.nlm.nih.gov/33977835/',
    finding: 'Leg extensions trained in the lengthened part of the range grew the vastus lateralis more.',
  },
  clark2019: {
    short: 'Clark, Lambert & Hunter (2019), J Strength Cond Res 33(10)',
    href: 'https://doi.org/10.1519/JSC.0000000000002144',
    finding: 'The hack squat needed much less trunk stabilisation than the back squat at the same relative load.',
  },
  larsen2025: {
    short: 'Larsen, Wolf, Schoenfeld et al. (2025)',
    href: 'https://www.ncbi.nlm.nih.gov/pmc/articles/PMC12277279/',
    finding: 'Over 8 weeks, dumbbell and cable lateral raises grew the lateral deltoid by statistically equivalent amounts.',
  },
  kassiano2023: {
    short: 'Kassiano et al. (2023), J Strength Cond Res 37(9)',
    href: 'https://pubmed.ncbi.nlm.nih.gov/37015016/',
    finding: 'Calf raises in the lengthened part of the range grew the medial gastrocnemius more than full range.',
  },

  // ---------- added for the library, checked Dec 2026 ----------
  contreras2015: {
    short: 'Contreras et al. (2015), J Appl Biomech 31(6)',
    href: 'https://doi.org/10.1123/jab.2014-0301',
    finding: 'At 10RM loads the barbell hip thrust drew more gluteus maximus and biceps femoris EMG than the back squat; vastus lateralis was similar.',
  },
  plotkin2023: {
    short: 'Plotkin et al. (2023), Front Physiol 14',
    href: 'https://www.ncbi.nlm.nih.gov/pmc/articles/PMC10593473/',
    finding: 'Nine weeks of hip thrusts or back squats grew the glutes similarly; squats grew the quads and adductors more.',
  },
  kubo2019: {
    short: 'Kubo, Ikebukuro & Yata (2019), Eur J Appl Physiol 119',
    href: 'https://doi.org/10.1007/s00421-019-04181-y',
    finding: 'Full squats grew the gluteus maximus and adductors more than half squats; knee-extensor growth was similar.',
  },
  gullett2009: {
    short: 'Gullett et al. (2009), J Strength Cond Res 23(1)',
    href: 'https://pubmed.ncbi.nlm.nih.gov/19002072/',
    finding: 'Front and back squats recruited the leg muscles similarly; the front squat loaded the knee with less compression.',
  },
  escamilla2002: {
    short: 'Escamilla et al. (2002), Med Sci Sports Exerc 34(4)',
    href: 'https://pubmed.ncbi.nlm.nih.gov/11932579/',
    finding: 'The sumo deadlift drew more vastus medialis and lateralis EMG than the conventional; the conventional more medial gastrocnemius.',
  },
  schoenfeld2015: {
    short: 'Schoenfeld et al. (2015), J Strength Cond Res 29(1)',
    href: 'https://scholar.google.com/scholar?q=Schoenfeld+Contreras+2015+Regional+Differences+in+Muscle+Activation+During+Hamstrings+Exercise',
    finding: 'The lying leg curl drew more lower-hamstring EMG than the stiff-legged deadlift: the hamstrings can be targeted regionally.',
  },
  mcallister2014: {
    short: 'McAllister et al. (2014), J Strength Cond Res 28(6)',
    href: 'https://doi.org/10.1519/JSC.0000000000000302',
    finding: 'Of the leg curl, good morning, glute-ham raise and RDL, hamstring EMG peaked in the RDL and glute-ham raise.',
  },
  bourne2017: {
    short: 'Bourne et al. (2017), Br J Sports Med 51(5)',
    href: 'https://pubmed.ncbi.nlm.nih.gov/27660368/',
    finding: 'Nordic curls and 45° hip extensions both lengthened biceps femoris fascicles; hip extensions grew its long head more.',
  },
  youdas2010: {
    short: 'Youdas et al. (2010), J Strength Cond Res 24(12)',
    href: 'https://pubmed.ncbi.nlm.nih.gov/21068680/',
    finding: 'The chin-up drew more biceps and pectoralis EMG than the pull-up; the pull-up more lower trapezius.',
  },
  lehman2005: {
    short: 'Lehman (2005), J Strength Cond Res 19(3)',
    href: 'https://pubmed.ncbi.nlm.nih.gov/16095407/',
    finding: 'A narrower bench press grip raised triceps activity, whatever the forearm rotation.',
  },
  solstad2020: {
    short: 'Solstad et al. (2020), J Sports Sci Med 19(4)',
    href: 'https://pubmed.ncbi.nlm.nih.gov/33239937/',
    finding: 'The barbell bench press drew more pectoralis, front delt and triceps EMG than dumbbell flyes over most of the lift.',
  },
  wakahara2012: {
    short: 'Wakahara et al. (2012), Eur J Appl Physiol 112(4)',
    href: 'https://pubmed.ncbi.nlm.nih.gov/21858666/',
    finding: 'Triceps regions most activated by elbow-extension training grew most over 12 weeks.',
  },
  escamilla2006: {
    short: 'Escamilla et al. (2006), Phys Ther 86(5)',
    href: 'https://pubmed.ncbi.nlm.nih.gov/16649890/',
    finding: 'Wheel roll-outs and pikes, hanging knee-ups with straps and the 30° reverse crunch activated the abdominals most of the exercises tested.',
  },
  ekstrom2003: {
    short: 'Ekstrom, Donatelli & Soderberg (2003), J Orthop Sports Phys Ther 33(5)',
    href: 'https://pubmed.ncbi.nlm.nih.gov/12774999/',
    finding: 'Prone horizontal abduction with external rotation drew the most middle trapezius EMG; the prone overhead raise the most lower trapezius.',
  },
  fenwick2009: {
    short: 'Fenwick, Brown & McGill (2009), J Strength Cond Res 23',
    href: 'https://pubmed.ncbi.nlm.nih.gov/19197209/',
    finding: 'The inverted row drew high lat and upper-back activity at low spine load; the bent-over row loaded the spine most.',
  },
} as const satisfies Record<string, Cite>;

export type CiteId = keyof typeof CITES;
