import { MatchProbabilities, Team, MatchH2H } from '../types/football';

/**
 * Calculates Poisson probability: P(k, lambda) = (lambda^k * e^(-lambda)) / k!
 */
function poissonProbability(k: number, lambda: number): number {
  if (lambda <= 0) return k === 0 ? 1 : 0;
  let factorial = 1;
  for (let i = 2; i <= k; i++) factorial *= i;
  return (Math.pow(lambda, k) * Math.exp(-lambda)) / factorial;
}

/**
 * Advanced Football Statistical Engine using Poisson distribution,
 * weighted form factor, and Head-to-Head adjustment.
 */
export function calculateMatchProbabilities(
  homeTeam: Team,
  awayTeam: Team,
  h2h: MatchH2H[] = []
): MatchProbabilities {
  // 1. Calculate Expected Goals (xG)
  // League average goals baseline ~ 1.35 per team
  const LEAGUE_AVG = 1.35;
  const safeAvg = (n: number) => Number.isFinite(n) && n >= 0 ? Math.min(n, 6) : LEAGUE_AVG;
  const HOME_ADVANTAGE = 0.22; // Home field advantage boost

  // Form multiplier from last 5 games (V = 3, N = 1, D = 0)
  const calcFormScore = (form: ('V' | 'N' | 'D')[]) => {
    if (!form.length) return 0.5;
    return form.reduce((acc, curr) => acc + (curr === 'V' ? 3 : curr === 'N' ? 1 : 0), 0) / (form.length * 3 || 1);
  };

  const homeFormFactor = 0.85 + calcFormScore(homeTeam.form) * 0.3; // 0.85 to 1.15
  const awayFormFactor = 0.85 + calcFormScore(awayTeam.form) * 0.3;

  // Expected goals
  const lambdaHome = Math.max(
    0.4,
    ((safeAvg(homeTeam.goalsScoredAvg) / LEAGUE_AVG) * (safeAvg(awayTeam.goalsConcededAvg) / LEAGUE_AVG) * LEAGUE_AVG + HOME_ADVANTAGE) * homeFormFactor
  );

  const lambdaAway = Math.max(
    0.3,
    ((safeAvg(awayTeam.goalsScoredAvg) / LEAGUE_AVG) * (safeAvg(homeTeam.goalsConcededAvg) / LEAGUE_AVG) * LEAGUE_AVG) * awayFormFactor
  );

  // 2. Compute 6x6 score probability matrix
  const MAX_GOALS = Math.max(16, Math.ceil(Math.max(lambdaHome, lambdaAway) + 10 * Math.sqrt(Math.max(lambdaHome, lambdaAway))));
  const matrix: number[][] = [];
  let homeWinSum = 0;
  let drawSum = 0;
  let awayWinSum = 0;

  let over15Sum = 0;
  let over25Sum = 0;
  let over35Sum = 0;

  const exactScores: { score: string; probability: number }[] = [];

  for (let h = 0; h < MAX_GOALS; h++) {
    matrix[h] = [];
    const pHome = poissonProbability(h, lambdaHome);
    for (let a = 0; a < MAX_GOALS; a++) {
      const pAway = poissonProbability(a, lambdaAway);
      const prob = pHome * pAway;
      matrix[h][a] = prob;

      exactScores.push({ score: `${h}-${a}`, probability: prob });

      if (h > a) homeWinSum += prob;
      else if (h === a) drawSum += prob;
      else awayWinSum += prob;

      const totalGoals = h + a;
      if (totalGoals > 1.5) over15Sum += prob;
      if (totalGoals > 2.5) over25Sum += prob;
      if (totalGoals > 3.5) over35Sum += prob;
    }
  }

  // Normalize 1N2 so sum equals 100%
  const total1N2 = homeWinSum + drawSum + awayWinSum;
  let homeWin = (homeWinSum / total1N2) * 100;
  let draw = (drawSum / total1N2) * 100;
  let awayWin = (awayWinSum / total1N2) * 100;

  // Keep all markets consistent with the same score distribution.
  // Allocate rounding remainder to the largest fractional parts.
  const units = [homeWin, draw, awayWin].map(p => p * 10);
  const rounded = units.map(Math.floor);
  const order = [0, 1, 2].sort((a,b) => (units[b]-rounded[b])-(units[a]-rounded[a]));
  const remainder = 1000-rounded.reduce((a,b)=>a+b,0);
  for (let i=0; i<remainder; i++) rounded[order[i]]++;
  [homeWin, draw, awayWin] = rounded.map(p => p/10);

  // Double chance
  const doubleChance1X = Math.round((homeWin + draw) * 10) / 10;
  const doubleChance12 = Math.round((homeWin + awayWin) * 10) / 10;
  const doubleChanceX2 = Math.round((draw + awayWin) * 10) / 10;

  // Over / Under
  const over15 = Math.round(over15Sum * 1000) / 10;
  const under15 = Math.round((100 - over15) * 10) / 10;

  const over25 = Math.round(over25Sum * 1000) / 10;
  const under25 = Math.round((100 - over25) * 10) / 10;

  const over35 = Math.round(over35Sum * 1000) / 10;
  const under35 = Math.round((100 - over35) * 10) / 10;

  // BTTS (Both Teams To Score)
  const pHomeZero = poissonProbability(0, lambdaHome);
  const pAwayZero = poissonProbability(0, lambdaAway);
  const bttsProb = (1 - pHomeZero) * (1 - pAwayZero);
  const bttsYes = Math.round(bttsProb * 1000) / 10;
  const bttsNo = Math.round((100 - bttsYes) * 10) / 10;

  // Top 5 Exact Scores
  const topExactScores = exactScores
    .sort((a, b) => b.probability - a.probability)
    .slice(0, 5)
    .map((s) => ({
      score: s.score,
      probability: Math.round(s.probability * 1000) / 10,
    }));

  // Recommendations
  let primaryRecommendation = '';
  let secondaryRecommendation = '';
  let riskLevel: 'Faible' | 'Modéré' | 'Élevé' = 'Modéré';

  if (homeWin >= 60) {
    primaryRecommendation = `Victoire ${homeTeam.name}`;
    secondaryRecommendation = over15 >= 75 ? `${homeTeam.name} ou Nul & +1.5 buts` : `1X Double Chance`;
    riskLevel = homeWin >= 72 ? 'Faible' : 'Modéré';
  } else if (awayWin >= 58) {
    primaryRecommendation = `Victoire ${awayTeam.name}`;
    secondaryRecommendation = `X2 Double Chance`;
    riskLevel = awayWin >= 70 ? 'Faible' : 'Modéré';
  } else if (over25 >= 65) {
    primaryRecommendation = `Plus de 2,5 buts`;
    secondaryRecommendation = bttsYes >= 60 ? `Les deux équipes marquent (Oui)` : `Plus de 1,5 buts`;
    riskLevel = 'Modéré';
  } else if (under25 >= 65) {
    primaryRecommendation = `Moins de 2,5 buts`;
    secondaryRecommendation = `Moins de 3,5 buts (Sécurité)`;
    riskLevel = under25 >= 72 ? 'Faible' : 'Modéré';
  } else if (bttsYes >= 68) {
    primaryRecommendation = `Les deux équipes marquent`;
    secondaryRecommendation = `Plus de 2,5 buts`;
    riskLevel = 'Modéré';
  } else {
    primaryRecommendation = doubleChance1X >= 70 ? `Double Chance 1X (${homeTeam.name}/Nul)` : `Moins de 3,5 buts`;
    secondaryRecommendation = `Score exact estimé : ${topExactScores[0].score}`;
    riskLevel = 'Élevé';
  }

  // Confidence is the estimated probability of the primary selection, not a calibrated success rate.
  const rawConfidence = primaryRecommendation === `Victoire ${homeTeam.name}` ? homeWin : primaryRecommendation === `Victoire ${awayTeam.name}` ? awayWin : primaryRecommendation === `Plus de 2,5 buts` ? over25 : primaryRecommendation === `Moins de 2,5 buts` ? under25 : primaryRecommendation === `Les deux équipes marquent` ? bttsYes : primaryRecommendation.startsWith(`Double Chance 1X`) ? doubleChance1X : under35;
  const uncertaintyFactors = [
    `Probabilités théoriques non calibrées sur des résultats réels`,
    `Facteur d'incertitude : Les cartons et décisions VAR imprévisibles`,
    `La météo et l'état de la pelouse peuvent altérer le jeu rapide`,
    `Rotation d'effectif ou fatigue des semaines européennes`,
  ];

  return {
    homeWin,
    draw,
    awayWin,
    doubleChance1X,
    doubleChance12,
    doubleChanceX2,
    over15,
    under15,
    over25,
    under25,
    over35,
    under35,
    bttsYes,
    bttsNo,
    topExactScores,
    confidenceScore: rawConfidence,
    primaryRecommendation,
    secondaryRecommendation,
    riskLevel,
    uncertaintyFactors,
  };
}

/**
 * Returns the accurate market odds corresponding to a match's primary recommendation.
 */
export function getRecommendationOdds(match: {
  homeTeam: { name: string };
  awayTeam: { name: string };
  probabilities: MatchProbabilities;
  odds: { home: number; draw: number; away: number; over25: number; under25: number; btts: number };
}): number {
  const rec = match.probabilities.primaryRecommendation;
  if (rec === `Victoire ${match.awayTeam.name}`) return match.odds.away;
  if (rec.includes('Plus de 2,5') || rec.includes('Plus de 2.5')) return match.odds.over25;
  if (rec.includes('Moins de 2,5') || rec.includes('Moins de 2.5')) return match.odds.under25;
  if (rec.includes('Moins de 3,5') || rec.includes('Moins de 3.5')) return 1.24;
  if (rec.includes('Les deux équipes marquent')) return match.odds.btts;
  if (rec.includes('Double Chance 1X')) {
    return Math.max(1.18, Number(((100 / Math.max(55, match.probabilities.doubleChance1X)) * 0.96).toFixed(2)));
  }
  return match.odds.home;
}
