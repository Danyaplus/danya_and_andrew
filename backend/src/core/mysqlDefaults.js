import { randomUUID } from 'node:crypto';
const fmt=new Intl.DateTimeFormat('en-CA',{timeZone:'Europe/Kyiv',year:'numeric',month:'2-digit',day:'2-digit'});
export function kyivDate(d=new Date()){const p=Object.fromEntries(fmt.formatToParts(d).map(x=>[x.type,x.value]));return `${p.year}-${p.month}-${p.day}`;}
export function shiftDate(s,n){const d=new Date(s+'T00:00:00Z');d.setUTCDate(d.getUTCDate()+n);return d.toISOString().slice(0,10);}
export function nextKyivMidnight(now=new Date()){const target=shiftDate(kyivDate(now),1);let hi=Date.parse(target+'T12:00:00Z'),lo=hi-86400000;while(hi-lo>1){const m=Math.floor((hi+lo)/2);if(kyivDate(new Date(m))>=target)hi=m;else lo=m;}return new Date(hi);}
const defaults={
 codumi_admin_account_bans:{reason:''},codumi_admin_audit:{reason:'',actor:'admin'},codumi_admin_coin_ledger:{source:'system'},codumi_admin_ip_bans:{reason:''},
 codumi_duel_invites:{id:randomUUID,expires_at:()=>new Date(Date.now()+900000)},codumi_game_availability:{status:'enabled'},codumi_market_categories:{id:randomUUID,icon:'✨'},
 codumi_market_legacy_overrides:{icon:'✨',description:'',art_style:()=>({})},codumi_market_products:{id:randomUUID,description:'',bundle_items:()=>[],art_mode:'emoji',art_symbol:'',art_style:()=>({})},
 codumi_market_sections:{subtitle:'',icon:'✨',item_ids:()=>[],legacy_item_ids:()=>[]},codumi_match_escrows:{state:'held'},codumi_notifications:{id:randomUUID,message:'',expires_at:nextKyivMidnight},
 codumi_platform_announcements:{id:randomUUID},codumi_player_progress:{game_ids:()=>[]},codumi_profile_extras:{site_background_id:'site-default',nickname_color:'#FFFFFF',saved_colors:()=>[]},
 codumi_profile_looks:{background_id:'sky',frame_id:'none',card_style_id:'classic',emblem_id:'emoji-star'},codumi_profile_showcase:{title_id:'none',badge_ids:()=>[],title_colors:()=>({})},
 codumi_server_events:{severity:'warning',details:'',review_state:'open',meta:()=>({})},codumi_support_tickets:{id:randomUUID,status:'new',images:()=>[],admin_note:''},
 codumi_verified_match_payouts:{receipt:()=>({})},direct_messages:{reactions:()=>({})},users:{language:'uk'}
};
export function insertDefaults(table,input){const row={...input};for(const [k,v] of Object.entries(defaults[table]||{}))if(row[k]===undefined)row[k]=typeof v==='function'?v():v;return row;}
