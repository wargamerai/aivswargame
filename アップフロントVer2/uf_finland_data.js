// フィンランド軍。数値はフィンランド軍カード（Finn 1〜34・40 の表裏の画像）から書き写した。
// uf_desert_data.js の後、uf_setup.js・uf_vehicle_data.js の前に読み込む。
UF_DESERT_SOLDIERS.fin = `#,階級,名前,CCV表,リーダー,武器カテゴリ,X値,武器名,射程0,射程1,射程2,射程3,射程4,射程5,士気,PT,戦死表,パニック,CCV裏,戦死裏,ルート/RNC,裏面備考
1,軍曹,VAARANIEMI,8/5,分隊長,短機関銃,X6,M/31 Suomi,0,0,0,1,3,5,5,51,8,6,4/1,9,0r RNC > 6,手札数減少
2,伍長,TIENSU,9/4,副分隊長,ボルトアクション小銃,X6,M/39 Mosin Nagant,0,1,1,2,2,3,4,40,8,5,5/0,9,0r RNC > 5,分隊長時のみ手札数減少
3,上等兵,NIUKKANEN,5/4,,軽機関銃,X6,M/26 Lahti-Saloranta,2,3,4,5,6,6,4,61,8,5,1/0,9,0r RNC > 5,副武器使用不可
4,兵卒,SILLANPAA,8/3,,ボルトアクション小銃,X6,M/39 Mosin Nagant,0,1,1,2,2,3,3,15,8,4,4/-1,9,0r RNC > 4,
5,兵卒,HAYHA,8/3,,ボルトアクション小銃,X6,M/39 Mosin Nagant,0,1,1,2,2,3,3,13,8,3,4/-1,9,0r RNC > 3,
6,兵卒,LEHTO,10/5,,ボルトアクション小銃,X6,M/39 Mosin Nagant,0,1,1,2,2,3,5,22,8,5,6/1,9,0r RNC > 5,
7,兵卒,VATAREN,7/2,,ボルトアクション小銃,X6,M/39 Mosin Nagant,0,1,1,2,2,3,2,8,8,2,3/-2,9,0r RNC > 2,
8,兵卒,TYKKYLAINEN,7/2,,ボルトアクション小銃,X6,M/39 Mosin Nagant,0,1,1,2,2,3,2,10,8,3,3/-2,9,0r RNC > 3,
9,兵卒,LIEVONENE,8/3,,ボルトアクション小銃,X6,M/39 Mosin Nagant,0,1,1,2,2,3,3,15,8,4,4/-1,9,0r RNC > 4,
10,兵卒,PUTTONEN,9/4,,ボルトアクション小銃,X6,M/39 Mosin Nagant,0,1,1,2,2,3,4,17,8,4,5/0,9,0r RNC > 4,
11,上等兵,CARPELAN,3/3,,パンツァーシュレック,[X3-6] X4-6,Panzerschreck,NA,NA,NA,0-1[2],0-2[0],0-3[0-1],3,66,8,4,-1/-1,9,0r RNC > 4,副武器使用不可 / 移動射撃不可 / 利用可能: 1944
12,上等兵,KANNIAINEN,4/3,,軽機関銃,X6,M/26 Lahti-Saloranta,2,3,4,5,6,6,3,46,8,4,0/-1,9,0r RNC > 4,副武器使用不可
13,上等兵,MAKELA,4/4,,中機関銃,[X5-6] X6,M/32-33 Maxim,6[3],7[4],8[4],9[5],10[5],11[6],4,98,8,5,0/0,9,0r RNC > 5,副武器使用不可 / 移動射撃不可
14,上等兵,KATAJISTO,3/4,,火炎放射器 *,X5-6,Flammenwerfer M41,NA,NA,NA,NA,NA,12,4,72,7,5,-1/0,8,0r RNC > 5,* 防御TEMなし、FF/INFボーナスなし / * 移動射撃半減なし / 副武器使用不可
15,兵卒,MARTTILA,10/5,,ボルトアクション小銃,X6,M/39 Mosin Nagant,0,1,1,2,2,3,5,25,8,6,6/1,9,0r RNC > 6,
16,兵卒,IMMONEN,3/3,,対戦車ライフル(効果0),X6,Boys,6/1,5/1,5/1,4/1,4/1,3/1,3,12,8,3,-1/-1,9,0r RNC > 3,側面: -1命中頻度 / 移動射撃不可 / 利用可能: 1939-1940
17,上等兵,KOUTANIEMI,8/5,,短機関銃,X6,M/31 Suomi,0,0,0,1,3,5,5,26,8,6,4/1,9,0r RNC > 6,
18,兵卒,KEMPPINEN,7/4,,短機関銃,X6,M/31 Suomi,0,0,0,1,3,5,4,18,8,4,3/0,9,0r RNC > 4,
19,兵卒,ISOMAKI,8/3,,ボルトアクション小銃,X6,M/39 Mosin Nagant,0,1,1,2,2,3,3,13,8,3,4/-1,9,0r RNC > 3,
20,兵卒,AHONEN,3/3,,対戦車ライフル(効果0・重),[X5-6] X6,LS/39 20mm,4[5]/1,3[5]/1,3[4]/1,2[4]/1,2[3]/1,1[3]/1,3,19,8,4,-1/-1,9,0r RNC > 4,移動射撃不可 / 利用可能: 1941
21,兵卒,ISOKOSKI,5/2,,短機関銃,X6,M/31 Suomi,0,0,0,1,3,5,2,11,8,3,1/-2,9,0r RNC > 3,
22,兵卒,KANKKUNNEN,6/3,,短機関銃,X6,M/31 Suomi,0,0,0,1,3,5,3,16,8,4,2/-1,9,0r RNC > 4,
23,軍曹,VAINOLA,7/4,分隊長,短機関銃,X6,M/31 Suomi,0,0,0,1,3,5,4,46,8,5,3/0,9,0r RNC > 5,手札数減少
24,伍長,LAITILA,8/5,副分隊長,短機関銃,X6,M/31 Suomi,0,0,0,1,3,5,5,43,8,5,4/1,9,0r RNC > 5,分隊長時のみ手札数減少
25,上等兵,VACCA,4/4,,50mm迫撃砲 2,[X4-6] X5-6,RM-50,1[3],0-1[1],0-2[0],0-3[0-1],NA/1FP,NA/2FP,4,61,8,4,0/0,9,0r RNC > 4,副武器使用不可 / 移動射撃不可 / 利用可能: 1941
26,兵卒,POLVINEN,7/2,,ボルトアクション小銃,X6,M/39 Mosin Nagant,0,1,1,2,2,3,2,10,8,3,2/-3,9,0r RNC > 3,
27,兵卒,LASSILA,7/2,,ボルトアクション小銃,X6,M/39 Mosin Nagant,0,1,1,2,2,3,2,8,8,2,3/-2,9,0r RNC > 2,`;

// 車両（30〜34・40）。BOG の数字は判定カードの列（1・2b・3・4c・5o・6・7w・8・9・0r）に合わせた
UF_DESERT_VEHICLES.fin = [
  {"image": 30, "name": "Vickers Mk E", "pt": 240, "ot": false, "fixedGun": false, "ce": {"ovr": 2, "fp": [2, 3, 4, 5, 6, 7], "hit": ["1", "0-1", "0-2", "0-3", "0-4", "0-5"], "bog": "0r", "bogW": "4c", "armor": {"is": 0, "k": 1}, "flank": {"is": 0, "k": 1}, "morale": 5, "ceVal": 9}, "bu": {"ovr": 1, "fp": [2, 3, 3, 4, 4, 5], "hit": ["3", "1", "0", "0-1", "0-2", "0-3"], "bog": "9", "bogW": "3", "armor": {"is": 0, "k": 1}, "flank": {"is": 0, "k": 1}}, "effect": {"infantry": 1, "box": 1}, "mgMalfunction": "X6"},
  {"image": 31, "name": "T-26S", "pt": 340, "ot": false, "fixedGun": false, "ce": {"ovr": 2, "fp": [2, 3, 4, 5, 6, 7], "hit": ["1", "0-1", "0-2", "0-3", "0-4", "0-5"], "bog": "0r", "bogW": "0r", "armor": {"i": 1, "s": 2, "k": 3}, "flank": {"i": 0, "s": 1, "k": 2}, "morale": 5, "ceVal": 9}, "bu": {"ovr": 1, "fp": [2, 3, 3, 4, 4, 5], "hit": ["3", "1", "0", "0-1", "0-2", "0-3"], "bog": "9", "bogW": "9", "armor": {"i": 1, "s": 2, "k": 3}, "flank": {"i": 0, "s": 1, "k": 2}}, "effect": {"infantry": 2, "box": 2}, "mgMalfunction": "X6"},
  {"image": 32, "name": "BT-5", "pt": 320, "ot": false, "fixedGun": false, "ce": {"ovr": 2, "fp": [2, 3, 4, 5, 6, 7], "hit": ["1", "0-1", "0-2", "0-3", "0-4", "0-5"], "bog": "9", "bogW": "0r", "armor": {"is": 0, "k": 1}, "flank": {"is": 0, "k": 1}, "morale": 5, "ceVal": 9}, "bu": {"ovr": 1, "fp": [2, 3, 3, 4, 4, 5], "hit": ["3", "1", "0", "0-1", "0-2", "0-3"], "bog": "8", "bogW": "9", "armor": {"is": 0, "k": 1}, "flank": {"is": 0, "k": 1}}, "effect": {"infantry": 2, "box": 2}, "mgMalfunction": "X6"},
  {"image": 33, "name": "BA-6", "pt": 190, "ot": false, "fixedGun": false, "ce": {"ovr": 2, "fp": [2, 3, 4, 5, 6, 7], "hit": ["1", "0-1", "0-2", "0-3", "0-4", "0-5"], "bog": "2b", "bogW": "6", "armor": {"is": -1, "k": 0}, "flank": {"i": -2, "s": -1, "k": 0}, "morale": 5, "ceVal": 9}, "bu": {"ovr": 1, "fp": [2, 3, 3, 4, 4, 5], "hit": ["3", "1", "0", "0-1", "0-2", "0-3"], "bog": "1", "bogW": "5o", "armor": {"is": -1, "k": 0}, "flank": {"i": -2, "s": -1, "k": 0}}, "effect": {"infantry": 1, "box": 1}, "mgMalfunction": "X6"},
  {"image": 34, "name": "BA-20", "pt": 140, "ot": false, "fixedGun": false, "ce": {"ovr": 1, "fp": [2, 3, 4, 5, 6, 7], "hit": null, "bog": "2b", "bogW": "6", "armor": {"i": -2, "s": -1, "k": 0}, "flank": {"i": -2, "s": -1, "k": 0}, "morale": 5, "ceVal": 9}, "bu": {"ovr": 0, "fp": [2, 3, 4, 5, 6, 7], "hit": null, "bog": "1", "bogW": "5o", "armor": {"i": -2, "s": -1, "k": 0}, "flank": {"i": -2, "s": -1, "k": 0}}, "effect": null, "mgMalfunction": "X6"},
  {"image": 40, "name": "StuG IIIG", "pt": 446, "ot": false, "fixedGun": true, "ce": {"ovr": 3, "fp": [6, 7, 8, 9, 10, 11], "hit": ["0", "0-1", "0-2", "0-3", "0-4", "0-5"], "bog": "4c", "bogW": "0r", "armor": {"i": 4, "s": 5, "k": 6}, "flank": {"i": 1, "s": 2, "k": 3}, "morale": 5, "ceVal": 9}, "bu": {"ovr": 2, "fp": [2, 3, 3, 4, 4, 5], "hit": ["2", "1", "0", "0-1", "0-2", "0-3"], "bog": "3", "bogW": "9", "armor": {"i": 4, "s": 5, "k": 6}, "flank": {"i": 1, "s": 2, "k": 3}}, "effect": {"infantry": 4, "box": 5}, "mgMalfunction": "X6"},
];

// 対戦車砲（28・29）
UF_DESERT_GUNS.fin = [
  {"number": 28, "name": "37mm PAK 36", "armor": 1, "infantry": 1, "range": ["1", "0-1", "0-2", "0-3", "0-4", "0-5"], "pt": 213, "ccvFront": "5/5", "ccvBack": "1/1", "morale": "5", "kiaFront": "9", "kiaBack": "9", "panic": "6", "rncRoute": "0r RNC > 6", "boxedDefense": {"morale": "3", "kiaFront": "7", "kiaBack": "7", "panic": "4"}, "xVal": "X5-6"},
  {"number": 29, "name": "45mm Pst/32", "armor": 2, "infantry": 2, "range": ["1", "0-1", "0-2", "0-3", "0-4", "0-5"], "pt": 255, "ccvFront": "5/5", "ccvBack": "1/1", "morale": "5", "kiaFront": "9", "kiaBack": "9", "panic": "6", "rncRoute": "0r RNC > 6", "boxedDefense": {"morale": "3", "kiaFront": "7", "kiaBack": "7", "panic": "4"}, "xVal": "X5-6"},
];
