// Conservative normalization: preserve reserve, youth and women's team markers.
export function clubIdentity(name:string):string {
 const tokens=name.normalize('NFKD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/ß/g,'ss').replace(/\b(?:f\.c\.|a\.f\.c\.|c\.f\.|s\.c\.)/g,' ').split(/[^a-z0-9]+/).filter(Boolean);
 const clean=tokens.filter(t=>!['fc','cf','afc','sc'].includes(t));
 const key=(clean.length?clean:tokens).join('');
 const aliases:Record<string,string>={manutd:'manchesterunited',manunited:'manchesterunited',mancity:'manchestercity',atleticodemadrid:'atleticomadrid',athleticclub:'athleticbilbao',bayernmunchen:'bayernmunich',internazionale:'intermilan',internazionalemilano:'intermilan',parissaintgermain:'parissaintgermain',psg:'parissaintgermain',sportinglisbon:'sportingcp',sportingclubeportugal:'sportingcp'};
 return aliases[key]||key;
}
