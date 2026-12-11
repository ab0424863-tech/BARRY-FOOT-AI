import type { AICoupon, FootballMatch, HistoricalCouponDay } from '../types/football';
export function settleCoupon(coupon: AICoupon, matches: FootballMatch[]): AICoupon {
  const selections = coupon.selections.map(s => {
    const m = matches.find(m => m.id === s.matchId && ['espn-live','api-football','football-data','sportmonks','thesportsdb','openligadb','goalserve'].includes(m.source || ''));
    if (!m) return s;
    if (m.scoreConflict) return {...s, isCancelled: false, isWon: undefined, realScore: undefined};
    if (m.status === 'cancelled') return {...s, isCancelled: true, isWon: undefined, realScore: undefined};
    if (m.status !== 'finished' || !Number.isInteger(m.homeScore) || !Number.isInteger(m.awayScore) || m.homeScore! < 0 || m.awayScore! < 0) return {...s, isCancelled: false, isWon: undefined, realScore: undefined};
    const h = m.homeScore!, a = m.awayScore!, p = s.prediction;
    let won: boolean | undefined;
    if (p === '1X & Moins de 3.5 buts') won = h >= a && h+a < 3.5;
    else if (/^1X \(.+\)$/.test(p)) won = h >= a;
    else if (/^X2 \(.+\)$/.test(p)) won = a >= h;
    else if (p === '12 (Pas de match nul)') won = h !== a;
    else if (p.startsWith('Victoire')) won = h > a && (!p.includes('+1.5') || h+a > 1.5);
    else if (p === 'Les 2 équipes marquent (Oui)' || p === 'Les 2 équipes marquent & +2.5 buts') won = h > 0 && a > 0 && (!p.includes('+2.5') || h+a > 2.5);
    else if (p === 'Plus de 1.5 buts') won = h+a > 1.5;
    else if (p === 'Plus de 2.5 buts') won = h+a > 2.5;
    return won === undefined ? {...s, isCancelled: false, isWon: undefined, realScore: undefined} : {...s, isCancelled: false, isWon: won, realScore: `${h}-${a}`};
  });
  const cancelled = selections.some(s => s.isCancelled === true);
  const status = selections.some(s => s.isWon === false) ? 'perdu' : selections.length > 0 && selections.every(s => s.isWon === true) ? 'gagné' : cancelled ? 'annulé' : 'en_attente';
  return {...coupon, selections, status};
}
export function archiveCoupons(coupons: AICoupon[]): HistoricalCouponDay[] {
  return [...new Set(coupons.map(c => c.dateKey))].sort().reverse().map(dateKey => {
    const day = coupons.filter(c => c.dateKey === dateKey);
    const wonCoupons = day.filter(c => c.status === 'gagné').length;
    const lostCoupons = day.filter(c => c.status === 'perdu').length;
    return {dateKey,date: day[0].date,totalCoupons: wonCoupons+lostCoupons,wonCoupons,lostCoupons,successRate: wonCoupons+lostCoupons ? Math.round(100*wonCoupons/(wonCoupons+lostCoupons)) : 0,coupons:day};
  });
}

// Reject malformed persisted records before rendering or calculating statistics.
export function readCouponLedger(raw: string | null): AICoupon[] {
  try {
    const data = JSON.parse(raw || '[]');
    if (!Array.isArray(data)) return [];
    return data.filter(c => c && typeof c.id === 'string' && typeof c.dateKey === 'string' && typeof c.title === 'string' && Number.isFinite(c.totalOdds) && Number.isFinite(c.confidence) && Array.isArray(c.selections) && c.selections.length > 0 && c.selections.every((s: any) => s && typeof s.matchId === 'string' && typeof s.prediction === 'string' && Number.isFinite(s.odds) && Number.isFinite(s.confidence)));
  } catch { return []; }
}

// Canonical market labels remove club names, not market conditions.
export function marketKey(p:string):string {
 if (/^1X \(/.test(p)) return '1X';
 if (/^X2 \(/.test(p)) return 'X2';
 if (/^12 \(/.test(p)) return '12';
 if (p.startsWith('Victoire ')) return p.includes('& +1.5 buts') ? 'Victoire domicile +1.5' : 'Victoire domicile';
 return p;
}

export function predictionMetrics(coupons:AICoupon[]){
 const unique=new Map<string,{p:number;y:number}>(); const conflicts=new Set<string>();
 for(const c of coupons)for(const s of c.selections){
 if(s.isCancelled||typeof s.isWon!=='boolean'||!Number.isFinite(s.confidence)||s.confidence<0||s.confidence>100)continue;
 const key=JSON.stringify([s.matchId,marketKey(s.prediction)]); const row={p:s.confidence/100,y:Number(s.isWon)}; const old=unique.get(key);
 if(old&&(old.y!==row.y||old.p!==row.p))conflicts.add(key); else if(!old)unique.set(key,row);
 }
 const rows=[...unique].filter(([k])=>!conflicts.has(k)).map(([,v])=>v);
 const bins=Array.from({length:10},(_,i)=>{const r=rows.filter(x=>Math.min(9,Math.floor(x.p*10))===i);return {lower:i*10,upper:(i+1)*10,count:r.length,mean:r.length?r.reduce((n,x)=>n+x.p,0)/r.length:null,observed:r.length?r.reduce((n,x)=>n+x.y,0)/r.length:null};});
 return {count:rows.length,excludedConflicts:conflicts.size,bins,brier:rows.length?rows.reduce((n,r)=>n+(r.p-r.y)**2,0)/rows.length:null,accuracy:rows.length?rows.reduce((n,r)=>n+r.y,0)/rows.length:null};
}

// Separate observed performance by canonical prediction market; no invented sample.
export function metricsByMarket(coupons:AICoupon[]){const markets=[...new Set(coupons.flatMap(c=>c.selections.map(s=>marketKey(s.prediction))))];return markets.map(market=>({market,...predictionMetrics(coupons.map(c=>({...c,selections:c.selections.filter(s=>marketKey(s.prediction)===market)})))}));}
