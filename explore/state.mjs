/** Pure URL state. Explicit route/language always wins stored preferences. */
export const ITEM_IDS=Object.freeze(['computer','finfold','music','books','about','work','writing','photography','games','aquarium']);
export const validId=id=>ITEM_IDS.includes(id)?id:null;
export const validLanguage=lang=>['en','zh'].includes(lang)?lang:null;
export function resolveLanguage(explicit,saved,locales=[],zone=''){
 const choice=validLanguage(explicit)||validLanguage(saved);
 if(choice)return choice;
 // Device preferences first. Local time zone is a fallback, no geolocation request.
 for(const tag of locales){
  const lang=String(tag).toLowerCase().split(/[-_]/)[0];
  if(lang==='en')return 'en';
  if(['zh','cmn','yue'].includes(lang))return 'zh';
 }
 return /^(Asia\/(Shanghai|Chongqing|Urumqi|Hong_Kong|Macau|Taipei)|PRC|Hongkong|ROC)$/.test(zone)?'zh':'en';
}
export function parseLocation(input){const url=new URL(input,'https://portfolio.local');const raw=url.searchParams.get('item');return {id:validId(raw),language:validLanguage(url.searchParams.get('lang')),invalidItem:raw!==null&&!validId(raw)};}
export function buildLocation(input,id,language){const url=new URL(input,'https://portfolio.local');if(validId(id))url.searchParams.set('item',id);else url.searchParams.delete('item');if(validLanguage(language))url.searchParams.set('lang',language);else url.searchParams.delete('lang');return url.pathname+url.search+url.hash;}
