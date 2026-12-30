import {
  SagarinDataset,
  SagarinMetadata,
  TeamRating,
  ConferenceRanking,
  GamePrediction,
  EigenvectorPrediction,
} from '../shared/types.js';

/**
 * Extracts page metadata from Sagarin HTML text.
 */
export function parseMetadata(text: string): SagarinMetadata {
  let seasonYear = new Date().getFullYear();
  let throughDate = '';
  let weekNumber = 0;
  let homeAdvantage = 2.67;
  let totalTeamsRated = 266;

  // e.g. "2026 COLLEGE FOOTBALL through results of DECEMBER 26 SATURDAY - WEEK 18"
  // or "2026 College Football through games of December 26 Saturday - Week 18"
  const headerMatch = text.match(/(\d{4})\s+COLLEGE FOOTBALL through (?:results|games) of\s+([A-Za-z0-9 ,]+?)\s*-\s*WEEK\s*(\d+)/i);
  if (headerMatch) {
    seasonYear = parseInt(headerMatch[1], 10);
    throughDate = headerMatch[2].trim();
    weekNumber = parseInt(headerMatch[3], 10);
  }

  // Home advantage: e.g. "HOME ADVANTAGE=[  2.67]" or "HOME ADVANTAGE=                  2.67"
  const homeAdvMatch = text.match(/HOME ADVANTAGE=\[\s*([0-9.-]+)\]/i) || text.match(/HOME ADVANTAGE=\s*([0-9.-]+)/i);
  if (homeAdvMatch) {
    homeAdvantage = parseFloat(homeAdvMatch[1]);
  }

  // Total teams: e.g. "266 TEAMS RATED"
  const teamsCountMatch = text.match(/(\d+)\s+TEAMS RATED/i);
  if (teamsCountMatch) {
    totalTeamsRated = parseInt(teamsCountMatch[1], 10);
  }

  return {
    seasonYear,
    throughDate,
    weekNumber,
    homeAdvantage,
    lastFetchedAt: new Date().toISOString(),
    totalTeamsRated,
  };
}

/**
 * Parses team ratings leaderboard from the main table.
 */
export function parseTeamRatings(text: string): TeamRating[] {
  const teams: TeamRating[] = [];
  const seenTeams = new Set<string>();

  // Look for the main team table which occurs before "Conference Rankings" or "By Conference"
  const confRankIndex = text.indexOf('Conference Rankings');
  const sliceEnd = confRankIndex !== -1 ? confRankIndex : text.length;
  const leaderboardSlice = text.substring(0, sliceEnd);

  // Line pattern:
  // e.g. "   1  Georgia              A  = 104.30   12   1   78.92(  17)    1   0  |    6   1  |  104.94    1 |  101.96    1 |  103.56    1 |  106.63    1  SEC                 (A)"
  // e.g. " 258  Presbyterian College AA =  18.76    4   7   29.68( 259)    0   0  |    0   0  |   18.83  258 |   24.46  255 |   13.98  262 |   12.08  262  PIONEER             (AA)"
  // e.g. " 267  ***UNRATED***        __ = -90.00    6  63    0.00(   0)    0   0  |    0   0  |  -90.00  267 |  -91.00  267 |  -90.00  267 |  -91.00  267  ___UNRATED___       (__)"
  const teamLineRegex = /^\s*(\d+)\s+([A-Za-z0-9*.\-&'() ]+?)\s+([A-Za-z_]+)\s*=\s*([0-9.-]+)\s+(\d+)\s+(\d+)\s+([0-9.-]+)\(\s*(\d+)\)\s+(\d+)\s+(\d+)\s*\|\s*(\d+)\s+(\d+)\s*\|\s*([0-9.-]+)\s+(\d+)\s*\|\s*([0-9.-]+)\s+(\d+)\s*\|\s*([0-9.-]+)\s+(\d+)\s*\|\s*([0-9.-]+)\s+(\d+)\s+(.+?)(?:\s+\(([A-Za-z0-9_]+)\))?\s*$/;

  const lines = leaderboardSlice.replace(/\r\n/g, '\n').replace(/\r/g, '\n').split('\n');
  for (const line of lines) {
    const match = line.match(teamLineRegex);
    if (!match) continue;

    const team = match[2].trim();
    if (seenTeams.has(team)) continue; // avoid duplicate parses
    seenTeams.add(team);

    const rank = parseInt(match[1], 10);
    const division = match[3].trim();
    const rating = parseFloat(match[4]);
    const wins = parseInt(match[5], 10);
    const losses = parseInt(match[6], 10);
    const scheduleRating = parseFloat(match[7]);
    const scheduleRank = parseInt(match[8], 10);
    const vsTop10Wins = parseInt(match[9], 10);
    const vsTop10Losses = parseInt(match[10], 10);
    const vsTop30Wins = parseInt(match[11], 10);
    const vsTop30Losses = parseInt(match[12], 10);

    const predictorRating = parseFloat(match[13]);
    const predictorRank = parseInt(match[14], 10);

    const goldenMeanRating = parseFloat(match[15]);
    const goldenMeanRank = parseInt(match[16], 10);

    const recentRating = parseFloat(match[17]);
    const recentRank = parseInt(match[18], 10);

    const strongRecentRating = parseFloat(match[19]);
    const strongRecentRank = parseInt(match[20], 10);

    const conference = match[21].trim();
    const conferenceDivision = (match[22] || division).trim();

    teams.push({
      rank,
      team,
      division,
      rating,
      wins,
      losses,
      scheduleRating,
      scheduleRank,
      vsTop10Wins,
      vsTop10Losses,
      vsTop30Wins,
      vsTop30Losses,
      predictor: { rating: predictorRating, rank: predictorRank },
      goldenMean: { rating: goldenMeanRating, rank: goldenMeanRank },
      recent: { rating: recentRating, rank: recentRank },
      strongRecent: { rating: strongRecentRating, rank: strongRecentRank },
      conference,
      conferenceDivision,
    });
  }

  // Sort by rank ascending
  return teams.sort((a, b) => a.rank - b.rank);
}

/**
 * Parses conference rankings table.
 */
export function parseConferenceRankings(text: string): ConferenceRanking[] {
  const conferences: ConferenceRanking[] = [];
  const seenNames = new Set<string>();

  // Find conference section
  const confSectionMatch = text.match(/CONFERENCE\s+CENTRAL MEAN\s+SIMPLE AVERAGE[\s\S]*?(?=By Conference|Predictions|EXPERIMENTAL|EIGENVECTOR|<\/pre>|$)/i);
  if (!confSectionMatch) return conferences;

  const confText = confSectionMatch[0];
  const lines = confText.split('\n');

  // e.g. "   1  SEC                 (A) =  83.92      84.15  (  1)     16      83.92  (  1)  84.1549( 8.6088)"
  // e.g. "  12  MISSOURI VALLEY     (AA)=  51.24      51.27  ( 12)      9      51.18  ( 12)  51.2659(11.2419)"
  // e.g. "  28  ___UNRATED___       (__)= -90.00     -90.00  ( 28)      1     -90.00  ( 28) -90.0000( 0.0000)"
  const confLineRegex = /^\s*(\d+)\s+([A-Za-z0-9\-_. ]+?)\s*\(([A-Za-z0-9_]+)\)\s*=\s*([0-9.-]+)\s+([0-9.-]+)\s*\(\s*\d+\)\s+(\d+)\s+([0-9.-]+)/;

  for (const line of lines) {
    const match = line.match(confLineRegex);
    if (!match) continue;

    const rank = parseInt(match[1], 10);
    const name = match[2].trim();
    if (seenNames.has(name)) continue;
    seenNames.add(name);

    const division = match[3].trim();
    const centralMean = parseFloat(match[4]);
    const simpleAverage = parseFloat(match[5]);
    const teamsCount = parseInt(match[6], 10);
    const win50 = parseFloat(match[7]);

    conferences.push({
      rank,
      name,
      division,
      centralMean,
      simpleAverage,
      win50,
      teamsCount,
    });
  }

  return conferences.sort((a, b) => a.rank - b.rank);
}

/**
 * Parses game predictions table (standard or experimental).
 */
export function parseGamePredictions(sectionText: string): GamePrediction[] {
  const predictions: GamePrediction[] = [];
  const lines = sectionText.replace(/\r\n/g, '\n').replace(/\r/g, '\n').split('\n');

  // e.g.:
  // "    1 N   Virginia Tech          4.42   5.12   8.68  -0.42  -1.33 @ Army West Point          163    62%   27.23  28.42  55.65  -1.18  47%  -114"
  // "    2 N @ Arizona                5.30   3.33   5.96   7.19   8.25   Duke                     179    64%   27.61  22.25  49.85   5.36  64%   180"
  // "    5 C   Oregon                 8.18   9.03   9.51   5.96   5.21 @ Houston                  241    71%   25.16  29.21  54.37  -4.05  39%  -157"
  const predRegex = /^\s*(\d+)\s+([NCH\s])\s+(@?\s*[A-Za-z0-9.\-&'() ]+?)\s+([0-9.-]+)\s+([0-9.-]+)\s+([0-9.-]+)\s+([0-9.-]+)\s+([0-9.-]+)\s+(@?\s*[A-Za-z0-9.\-&'() ]+?)\s+([0-9.-]+)\s+(\d+)%\s+([0-9.-]+)\s+([0-9.-]+)\s+([0-9.-]+)\s+([0-9.-]+)/;

  for (const line of lines) {
    const match = line.match(predRegex);
    if (!match) continue;

    const gameIndex = parseInt(match[1], 10);
    const locationType = match[2].trim() || 'H';
    
    let rawFav = match[3].trim();
    const favoriteHome = rawFav.startsWith('@');
    const favoriteTeam = rawFav.replace(/^@\s*/, '').trim();

    const ratingSpread = parseFloat(match[4]);
    const predictorSpread = parseFloat(match[5]);
    const goldenMeanSpread = parseFloat(match[6]);
    const recentSpread = parseFloat(match[7]);
    const strongRecentSpread = parseFloat(match[8]);

    let rawUnderdog = match[9].trim();
    const underdogHome = rawUnderdog.startsWith('@');
    const underdogTeam = rawUnderdog.replace(/^@\s*/, '').trim();

    const moneyLine = parseFloat(match[10]);
    const winProbability = parseInt(match[11], 10);
    const projectedHomeScore = parseFloat(match[12]);
    const projectedAwayScore = parseFloat(match[13]);
    const projectedTotalScore = parseFloat(match[14]);
    const homeMargin = parseFloat(match[15]);

    predictions.push({
      gameIndex,
      locationType,
      favoriteTeam,
      favoriteHome,
      underdogTeam,
      underdogHome,
      ratingSpread,
      predictorSpread,
      goldenMeanSpread,
      recentSpread,
      strongRecentSpread,
      moneyLine,
      winProbability,
      projectedHomeScore,
      projectedAwayScore,
      projectedTotalScore,
      homeMargin,
    });
  }

  return predictions;
}

/**
 * Parses eigenvector analysis table.
 */
export function parseEigenvectorPredictions(text: string): EigenvectorPrediction[] {
  const eigenvectorPredictions: EigenvectorPrediction[] = [];
  const eigenIdx = text.indexOf('EIGENVECTOR Analysis');
  if (eigenIdx === -1) return eigenvectorPredictions;

  const eigenText = text.substring(eigenIdx);
  const lines = eigenText.replace(/\r\n/g, '\n').replace(/\r/g, '\n').split('\n');

  // e.g.:
  // "    1 N@ Army West Point        7.18   217   69%    Virginia Tech"
  // "    4 N  Oklahoma State         3.40   146   59%  @ Clemson"
  // "    5 C@ Houston                0.75   109   52%    Oregon"
  // "   10 C  UCLA                  12.92   384   79%  @ SMU"
  const eigenRegex = /^\s*(\d+)\s+([NCH\s])\s*(@?\s*[A-Za-z0-9.\-&'() ]+?)\s+([0-9.-]+)\s+(\d+)\s+(\d+)%\s+(@?\s*[A-Za-z0-9.\-&'() ]+?)\s*$/;

  for (const line of lines) {
    if (line.includes('endfile') || line.includes('Top_of_Page') || line.includes('EFAVORITE')) continue;
    const match = line.match(eigenRegex);
    if (!match) continue;

    const gameIndex = parseInt(match[1], 10);
    const locationType = match[2].trim() || 'H';

    let rawFav = match[3].trim();
    const favoriteHome = rawFav.startsWith('@');
    const favoriteTeam = rawFav.replace(/^@\s*/, '').trim();

    const spread = parseFloat(match[4]);
    const odds = parseInt(match[5], 10);
    const confidencePercent = parseInt(match[6], 10);

    let rawUnderdog = match[7].trim();
    const underdogHome = rawUnderdog.startsWith('@');
    const underdogTeam = rawUnderdog.replace(/^@\s*/, '').trim();

    eigenvectorPredictions.push({
      gameIndex,
      locationType,
      favoriteTeam,
      favoriteHome,
      spread,
      odds,
      confidencePercent,
      underdogTeam,
      underdogHome,
    });
  }

  return eigenvectorPredictions;
}

/**
 * Main parser entry point that takes full raw HTML text and produces SagarinDataset.
 */
export function parseSagarinText(htmlContent: string): SagarinDataset {
  const metadata = parseMetadata(htmlContent);
  const teams = parseTeamRatings(htmlContent);
  const conferences = parseConferenceRankings(htmlContent);

  // Predictions sections
  let standardPredText = '';
  let experimentalPredText = '';

  const predStart = htmlContent.indexOf('Predictions_with_Totals_and_Moneylines');
  const expStart = htmlContent.indexOf('EXPERIMENTAL NUMBERS INVOLVING HOME-AWAY ADJUSTMENTS');
  const eigenStart = htmlContent.indexOf('EIGENVECTOR Analysis');

  if (predStart !== -1) {
    const end = expStart !== -1 ? expStart : (eigenStart !== -1 ? eigenStart : htmlContent.length);
    standardPredText = htmlContent.substring(predStart, end);
  }

  if (expStart !== -1) {
    const end = eigenStart !== -1 ? eigenStart : htmlContent.length;
    experimentalPredText = htmlContent.substring(expStart, end);
  }

  const predictions = parseGamePredictions(standardPredText);
  const experimentalPredictions = parseGamePredictions(experimentalPredText);
  const eigenvectorPredictions = parseEigenvectorPredictions(htmlContent);

  return {
    metadata,
    teams,
    conferences,
    predictions,
    experimentalPredictions,
    eigenvectorPredictions,
  };
}
