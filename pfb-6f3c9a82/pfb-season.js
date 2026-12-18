'use strict';

const PFBSeason = (() => {
    const VERSION = 1;
    const LARGE_LEAD = 5;
    const STEAL_WATCH_PERCENT = 60;
    const LEAGUES = {
        CL: {name:'セ・リーグ', clubs:['Tigers','Baystars','Giants','Dragons','Carp','Swallows']},
        PL: {name:'パ・リーグ', clubs:['Hawks','Fighters','Buffaloes','Eagles','Lions','Marines']}
    };
    const START_DAY = Date.UTC(2026,2,31);
    const DAY_MS = 86400000;
    const COLUMN=['G','PA','AB','H','2B','3B','HR','R','RBI','BB','HBP','SO','SH','SF','SB','CS','PG','GS','IP','BF','PH','PBB','PHBP','PK','PR','W','L','SV','SHOCK'];
    const PROFILES = [
        {name:'早めの継投', pen:4, attack:1, lateDefense:false, pinch:7},
        {name:'先発を信頼', pen:6, attack:0, lateDefense:false, pinch:8},
        {name:'リードを守る', pen:5, attack:0, lateDefense:true, pinch:8},
        {name:'打撃を優先', pen:5, attack:2, lateDefense:false, pinch:6}
    ];
    const NAMES = {Tigers:'阪神',Baystars:'DeNA',Giants:'巨人',Dragons:'中日',Carp:'広島',Swallows:'ヤクルト',
        Hawks:'ソフトバンク',Fighters:'日本ハム',Buffaloes:'オリックス',Eagles:'楽天',Lions:'西武',Marines:'ロッテ'};
    const DOMES = new Set(['Giants','Dragons','Hawks','Fighters','Buffaloes','Lions']);
    // 2026年の本物の公式戦日程（実際に行われた日、858試合・交流戦108試合を含む）。月日＋ホーム＋ビジター
    const REAL_CODES = {T:'Tigers',B:'Baystars',G:'Giants',D:'Dragons',C:'Carp',S:'Swallows',
        H:'Hawks',F:'Fighters',O:'Buffaloes',E:'Eagles',L:'Lions',M:'Marines'};
    const REAL_2026 = '0327GT 0327BS 0327CD 0327ML 0327OE 0327HF 0328GT 0328BS 0328CD 0328ML 0328OE 0328HF 0329GT 0329BS 0329CD 0329ML 0329OE 0329HF 0331SC 0331DG 0331TB 0331FM 0331EH 0331LO 0401DG 0401TB 0401FM 0401EH 0401LO 0402SC 0402DG 0402TB 0402FM 0402EH 0402LO 0403GB 0403SD 0403CT 0403FO 0403LE 0403MH 0404GB 0404SD 0404CT 0404FO 0404LE 0404MH 0405GB 0405SD 0405CT 0405FO 0405LE 0405MH 0407BD 0407TS 0407CG 0407EF 0407OM 0407HL 0408BD 0408TS 0408CG 0408EF 0408OM 0408HL 0409TS 0409EF 0409OM 0409HL 0410GS 0410DT 0410LM 0411GS 0411BC 0411DT 0411FH 0411EO 0411LM 0412GS 0412BC 0412DT 0412FH 0412EO 0412LM 0414SB 0414DC 0414TG 0414MF 0414OL 0414HE 0415DC 0415MF 0415OL 0415HE 0416SB 0416TG 0416MF 0416OL 0416HE 0417SG 0417TD 0417CB 0417FL 0417EM 0417HO 0418SG 0418TD 0418CB 0418FL 0418EM 0418HO 0419SG 0419TD 0419CB 0419FL 0419EM 0419HO 0421GD 0421BT 0421CS 0421FE 0421LH 0421MO 0422GD 0422BT 0422CS 0422FE 0422LH 0422MO 0423CS 0423FE 0423LH 0424BG 0424DS 0424OF 0425BG 0425DS 0425TC 0425EL 0425OF 0425HM 0426BG 0426DS 0426TC 0426EL 0426OF 0428GC 0428ST 0428DB 0428LF 0428ME 0428OH 0429GC 0429ST 0429DB 0429LF 0429ME 0429OH 0430GC 0430ST 0430DB 0430LF 0501SB 0501TG 0501CD 0501FO 0501ML 0501HE 0502SB 0502TG 0502CD 0502FO 0502ML 0502HE 0503SB 0503TG 0503FO 0503ML 0503HE 0504GS 0504BC 0504DT 0504EF 0504LH 0504OM 0505GS 0505BC 0505DT 0505EF 0505LH 0505OM 0506GS 0506BC 0506DT 0506EF 0506LH 0506OM 0508DG 0508TB 0508CS 0508LE 0508OF 0508HM 0509DG 0509TB 0509CS 0509LE 0509OF 0509HM 0510DG 0510TB 0510CS 0510LE 0510OF 0510HM 0512GC 0512ST 0512BD 0512EO 0512MF 0512HL 0513GC 0513ST 0513BD 0513MF 0513HL 0514BD 0514EO 0514MF 0515GB 0515DS 0515TC 0515FL 0515EH 0515MO 0516GB 0516DS 0516TC 0516FL 0516EH 0516MO 0517GB 0517DS 0517TC 0517FL 0517EH 0517MO 0519SG 0519TD 0519CB 0519FE 0519LM 0519OH 0520TD 0520CB 0520FE 0520LM 0520OH 0521SG 0521CB 0522GT 0522DC 0522EM 0522LO 0522HF 0523GT 0523BS 0523DC 0523EM 0523LO 0523HF 0524GT 0524BS 0524DC 0524EM 0524LO 0524HF 0526GH 0526SL 0526BO 0526DE 0526TF 0526CM 0527GH 0527SL 0527BO 0527DE 0527TF 0527CM 0528GH 0528SL 0528BO 0528DE 0528TF 0528CM 0529FG 0529ES 0529LB 0529MT 0529OD 0529HC 0530FG 0530ES 0530LB 0530MT 0530OD 0530HC 0531FG 0531ES 0531LB 0531MT 0531OD 0531HC 0602GO 0602SM 0602BE 0602DH 0603GO 0603SM 0603BE 0603DH 0603TL 0603CF 0604GO 0604SM 0604BE 0604DH 0604TL 0604CF 0605GM 0605SF 0605BH 0605DL 0605TE 0605CO 0606GM 0606SF 0606BH 0606DL 0606TE 0606CO 0607GM 0607SF 0607BH 0607DL 0607CO 0609FB 0609EG 0609LC 0609MD 0609OS 0609HT 0610FB 0610EG 0610LC 0610MD 0610OS 0610HT 0611FB 0611EG 0611LC 0611MD 0611OS 0611HT 0612FD 0612EC 0612LG 0612MB 0612OT 0612HS 0613FD 0613EC 0613LG 0613MB 0613OT 0613HS 0614FD 0614EC 0614LG 0614MB 0614OT 0614HS 0616TL 0616CF 0617TE 0619GD 0619SC 0619BT 0619FH 0619ME 0619OL 0620GD 0620SC 0620FH 0620OL 0621GD 0621SC 0621BT 0621FH 0621ME 0621OL 0622EL 0623DB 0623TS 0623CG 0623FM 0623EL 0623HO 0624DB 0624FM 0624HO 0625DB 0625EL 0625HO 0626LF 0627CT 0627LF 0627OE 0628SD 0628BG 0628CT 0628LF 0628MH 0628OE 0630GS 0630BC 0630TD 0630FO 0630EM 0630HL 0701GS 0701FO 0701EM 0701HL 0702BC 0702TD 0702FO 0702HL 0703SB 0703DG 0703TC 0703EF 0703OL 0703HM 0704SB 0704DG 0704EF 0704HM 0705SB 0705DG 0705TC 0705EF 0705OL 0705HM 0707GT 0707BD 0707CS 0707LE 0707MF 0707OH 0708GT 0708BD 0708CS 0708LE 0708MF 0708OH 0709GT 0709BD 0709CS 0710BG 0710DC 0710TS 0710FL 0710MO 0710HE 0711BG 0711DC 0711TS 0711FL 0711MO 0711HE 0712BG 0712DC 0712TS 0712FL 0712MO 0712HE 0714SG 0714DT 0714CB 0714FH 0714EO 0714LM 0715SG 0715DT 0715CB 0715FH 0715EO 0715LM 0716SG 0716DT 0716FH 0716EO 0716LM 0717GD 0717BS 0717CT 0718GD 0718BS 0718CT 0718EL 0718MH 0718OF 0719GD 0719BS 0719CT 0719EL 0719MH 0719OF 0720GC 0720SD 0720TB 0720EL 0720MH 0720OF 0721GC 0721SD 0721TB 0721HO 0722GC 0722SD 0722TB 0722LF 0722ME 0722HO 0723LF 0723ME 0723HO 0724SC 0724DB 0724TG 0724LH 0724OM 0725SC 0725DB 0725TG 0725FE 0725LH 0725OM 0726SC 0726DB 0726TG 0726FE 0726LH 0726OM 0731GB 0731ST 0731CD 0731FM 0731LO 0801GB 0801ST 0801CD 0801FM 0801EH 0801LO 0802GB 0802ST 0802CD 0802FM 0802EH 0802LO 0803OE 0804BT 0804DS 0804CG 0804ML 0804HF 0805BT 0805DS 0805CG 0805ML 0805OE 0805HF 0806BT 0806DS 0806CG 0806OE 0806HF 0807GS 0807BC 0807TD 0807FE 0807LH 0807MO 0808GS 0808BC 0808TD 0808FE 0808LH 0808MO 0809GS 0809BC 0809TD 0809FE 0809LH 0809MO 0811GT 0811DB 0811FL 0811EO 0811HM 0812GT 0812SC 0812DB 0812FL 0812EO 0812HM 0813GT 0813DB 0813FL 0813EO 0813HM 0814SB 0814DG 0814CT 0814LM 0814OF 0814HE 0815SB 0815DG 0815CT 0815LM 0815OF 0815HE 0816SB 0816DG 0816CT 0816LM 0816OF 0816HE 0818BG 0818TS 0818CD 0818FH 0818EM 0818LO 0819BG 0819TS 0819CD 0819FH 0819EM 0819LO 0820BG 0820TS 0820CD 0820FH 0820EM 0820LO 0821GC 0821BT 0821DS 0821EL 0821MF 0822GC 0822DS 0822EL 0822HO 0823GC 0823BT 0823DS 0823EL 0823MF 0823HO 0825SG 0825DT 0825CB 0825LF 0825MH 0825OE 0826SG 0826DT 0826CB 0826LF 0826MH 0826OE 0827SG 0827DT 0827CB 0827MH 0827OE 0828BD 0828TG 0828CS 0828FM 0828LE 0828OH 0829BD 0829TG 0829CS 0829FM 0829LE 0829OH 0830BD 0830TG 0830CS 0830FM 0830LE 0830OH 0901GB 0901ST 0901DC 0901FH 0901EO 0901ML 0902GB 0902ST 0902DC 0902FH 0902EO 0903ST 0903DC 0904SD 0904CG 0904EF 0904OM 0904HL 0905SD 0905TB 0905CG 0905EF 0905OM 0905HL 0906TB 0906CG 0906EF 0906OM 0906HL 0908GD 0908BS 0908ME 0908OL 0908HF 0909GD 0909BS 0909TC 0909ME 0909OL 0909HF 0910GD 0910BS 0910ME 0910OL 0910HF 0911CB 0911OL 0911HM 0912GT 0912DS 0912CB 0912LF 0912OE 0912HM 0913SC 0913BG 0913TD 0913LF 0913HM 0914SC 0914BG 0914TD 0915SC 0915BG 0915TD 0915FM 0915EL 0915OH 0916ME 0916OH 0917SB 0917TC 0917FL 0917ME 0917OH 0918GD 0918BS 0918TC 0919GD 0919BS 0919TC 0919FO 0919EH 0919ML 0920GS 0920DC 0920TB 0920FO 0920EH 0921DC 0921TB 0921FO 0922ST 0922BD 0922CG 0922FE 0922MO 0922HL 0923ST 0923BD 0923CG 0923FE 0923MO 0923HL 0924CG 0924FE 0925SD 0925BT 0925CG 0925LM 0925OH 0926SD 0926BT 0926LM 0926OF 0926HE 0927GS 0927BC 0927LE 0927MF 0927HO 0928BC 0928LE 0928MF 0929GC 0929EM 0929LO 0930TS 0930EM 1001TG 1001CD 1001EH 1001MF 1002SG 1002MH 1003GB 1003SD 1003CT 1003EO 1003MH 1004SC 1004BT 1004ME 1005EH 1005ML 1006TC 1006ML 1007TC 1008TS';
    // 2026年のポストシーズンの初日（CSファースト10/10、CSファイナル10/14、日本シリーズ10/24）
    const REAL_POST = {first:Date.UTC(2026,9,10),final:Date.UTC(2026,9,14),japan:Date.UTC(2026,9,24)};

    const suffix = team => String(team).trim().split(/\s+/).at(-1);
    const nameOf = team => NAMES[suffix(team)] || team;
    const leagueOf = team => Object.keys(LEAGUES).find(key => LEAGUES[key].clubs.includes(suffix(team)));
    const dateOf = day => new Date(START_DAY + day * DAY_MS);
    const dayText = day => dateOf(day).toLocaleDateString('ja-JP',{timeZone:'UTC',month:'numeric',day:'numeric',weekday:'short'});
    const playDay = day => dateOf(day).getUTCDay() === 1 ? day+1 : day;
    const idOf = row => row?._seasonId || (row ? String(row.Index) : '');
    const real = row => Boolean(row?.['チーム']) && !row._anonymous;
    function usageLimit(row) {
        if (!real(row)) return null;
        const pitcher = isPitcher(row);
        const value = String(row[pitcher ? '投球回' : '打数'] ?? '').trim().normalize('NFKC');
        if (pitcher && /^\d+(?:\.[012])?$/.test(value)) {
            const [whole, fraction] = value.split('.');
            return Number(whole) * 3 + Number(fraction || 0);
        }
        if (!pitcher && /^\d+$/.test(value)) return Number(value);
        if (typeof PFB_ACTUAL_USAGE === 'undefined') return null;
        const team = PFB_ACTUAL_USAGE[row._actualUsageTeam || row['チーム']];
        const name = rowName(row).replace(/\s/g, '');
        return team && Object.hasOwn(team, name) ? team[name] : null;
    }

    function usageExhausted(season, row) {
        const maximum = usageLimit(row);
        if (maximum === null) return false;
        const id = idOf(row);
        const stat = isPitcher(row) ? 'IP' : 'AB';
        return (season.stats?.[id]?.[stat] || 0) + (season.postStats?.[id]?.[stat] || 0) >= maximum;
    }
    const rowName = row => row?.['氏名'] || '';
    const escape = value => String(value ?? '').replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;');
    const statLine = () => Object.fromEntries(COLUMN.map(key => [key,0]));
    const standingsLine = () => ({w:0,l:0,t:0,r:0,ra:0});
    const percent = (n,d) => d ? n/d : 0;
    const rateText = value => value.toFixed(3).replace(/^0\./,'.');

    function teamsIn(data,key) {
        const found = new Map(data.filter(real).map(row => [suffix(row['チーム']),row['チーム']]));
        return LEAGUES[key].clubs.map(club => found.get(club)).filter(Boolean);
    }

    function leagueCalendar(teams,league) {
        const games = [];
        let rotation = [...teams];
        const rounds = [];
        for (let round = 0; round < 5; round++) {
            rounds.push(Array.from({length:3},(_,index) => [rotation[index],rotation[5-index]]));
            rotation = [rotation[0],rotation.at(-1),...rotation.slice(1,-1)];
        }
        for (let block = 0; block < 45; block++) {
            const cycle = Math.floor(block/5);
            const start = Math.floor(block/2)*7 + (block%2)*3;
            const length = cycle === 8 ? 2 : 3;
            for (let day = 0; day < length; day++) {
                for (const [index,pair] of rounds[block%5].entries()) {
                    const flip=(cycle+index+block%5)%2===1;
                    const [away,home] = flip ? [...pair].reverse() : pair;
                    games.push({id:`${league}-${block}-${day}-${index}`,league,phase:'regular',day:start+day,away,home});
                }
            }
        }
        return games;
    }

    function realCalendar(clubs) {
        const bySuffix = new Map([...clubs.CL,...clubs.PL].map(team => [suffix(team),team]));
        return REAL_2026.split(' ').map((item,index) => {
            const day = Math.round((Date.UTC(2026,Number(item.slice(0,2))-1,Number(item.slice(2,4)))-START_DAY)/DAY_MS);
            const home = bySuffix.get(REAL_CODES[item[4]]), away = bySuffix.get(REAL_CODES[item[5]]);
            const league = leagueOf(home);
            const interleague = league !== leagueOf(away);
            return {id:`R-${item}-${index}`,league,phase:'regular',day,away,home,...(interleague ? {interleague:true,label:'交流戦'} : {})};
        });
    }
    const postDay = key => Math.round((REAL_POST[key]-START_DAY)/DAY_MS);

    // 今のシーズンを本物の日程に切り替える: 済んだ試合はそのまま、まだの公式戦を本物の日程（その日から先）に入れ替える
    function applyRealSchedule(season) {
        if (!season || season.realSchedule) return false;
        season.realSchedule = true;
        season.interRecords ||= {};
        if (season.stage !== 'regular') return true;
        const playedToday = season.fixtures.some(f => f.day === season.day && f.result);
        const from = playedToday ? season.day + 1 : season.day;
        season.fixtures = season.fixtures.filter(f => f.phase !== 'regular' || f.result || f.cancelled || f.day < from);
        season.fixtures.push(...realCalendar(season.clubs).filter(f => f.day >= from));
        advanceSchedule(season);
        return true;
    }

    function interRank(season) {
        const teams = [...season.clubs.CL,...season.clubs.PL];
        const line = team => season.interRecords?.[team] || standingsLine();
        const wins = (team,opponent) => season.fixtures.filter(f => f.interleague && f.result &&
            (f.home === team && f.away === opponent && f.result[1] > f.result[0] || f.away === team && f.home === opponent && f.result[0] > f.result[1])).length;
        return teams.map(team => [team,line(team)]).sort((a,b) => percent(b[1].w,b[1].w+b[1].l) - percent(a[1].w,a[1].w+a[1].l) ||
            b[1].w-a[1].w || wins(b[0],a[0]) - wins(a[0],b[0]) || b[1].r-b[1].ra-(a[1].r-a[1].ra));
    }

    function create(data,league,team) {
        const clubs = {CL:teamsIn(data,'CL'),PL:teamsIn(data,'PL')};
        if (clubs.CL.length !== 6 || clubs.PL.length !== 6 || !clubs[league]?.includes(team)) {
            throw new Error('12球団がそろった選手データCSVを読み込んでください。');
        }
        const days = realCalendar(clubs).sort((a,b) => a.day-b.day);
        return {version:VERSION,league,team,clubs,day:days[0].day,fixtures:days,stage:'regular',realSchedule:true,interRecords:{},
            champion:null,leagueChampions:{},series:{},stats:{},postStats:{},usage:{},injuries:{},
            pitching:{},longInjuries:{},news:[],records:{},reports:{},pitchTotals:{},postPitchTotals:{},playerInfo:{},active:null};
    }

    function rank(season,league) {
        const order = season.clubs[league].map(team => [team,season.records[team] || standingsLine()]);
        return order.sort((a,b) => percent(b[1].w,b[1].w+b[1].l) - percent(a[1].w,a[1].w+a[1].l) ||
            b[1].w-a[1].w || headToHead(season,b[0],a[0]) - headToHead(season,a[0],b[0]) ||
            b[1].r-b[1].ra-(a[1].r-a[1].ra));
    }

    function headToHead(season,team,opponent) {
        let wins = 0;
        for (const game of season.fixtures) {
            if (game.phase !== 'regular' || !game.result) continue;
            const {away,home,result:[a,h]} = game;
            if (home === team && away === opponent && h>a || away === team && home === opponent && a>h) wins++;
        }
        return wins;
    }

    function fixture(season) {
        return season.fixtures.find(game => !game.result && !game.cancelled && !game.skipped);
    }

    function seriesFixture(season,series,day) {
        const index = series.played;
        const home = series.stage === '日本シリーズ' && index >= 2 && index <= 4 ? series.challenger : series.host;
        const game = {id:`${series.id}-${index+1}`,league:series.league,phase:series.id,
            label:`${series.stage} 第${index+1}戦`,day:playDay(day),home,
            away:home === series.host ? series.challenger : series.host,noDraw:series.stage === '日本シリーズ' && index >= 7};
        season.fixtures.push(game);
    }

    function openSeries(season,id,league,stage,host,challenger,day,advantage = 0,required = 2,max = 3) {
        const series = {id,league,stage,host,challenger,hostWins:advantage,awayWins:0,required,max,played:0,winner:null};
        season.series[id] = series;
        seriesFixture(season,series,day);
    }

    function gb(leader,row) {
        return ((leader.w-row.w)+(row.l-leader.l))/2;
    }

    function finishRound(season,game) {
        const series = season.series[game.phase];
        if (!series) return;
        const [away,home]=game.result;
        const winner = away === home ? null : away>home ? game.away : game.home;
        if (winner === series.host) series.hostWins++;
        if (winner === series.challenger) series.awayWins++;
        series.played++;
        const clinched = series.hostWins >= series.required || series.awayWins >= series.required;
        const locked = series.played >= series.max || series.hostWins >= series.awayWins + series.max - series.played;
        if (!clinched && (series.stage === '日本シリーズ' || !locked)) {
            const breakDay = series.stage === '日本シリーズ' && [2,5].includes(series.played) ? 2 : 1;
            seriesFixture(season,series,game.day+breakDay);
            return;
        }
        series.winner = series.hostWins >= series.awayWins ? series.host : series.challenger;
        season.news.unshift({day:game.day,text:`${nameOf(series.winner)}が${series.stage}を制す`});
        if (series.stage === 'CSファースト') {
            const ranked = rank(season,series.league);
            const lead = ranked[0];
            const rival = ranked.find(([team]) => team === series.winner);
            const extra = gb(lead[1],rival[1]) >= 10 || percent(rival[1].w,rival[1].w+rival[1].l) < .5;
            const finalDay = season.realSchedule ? Math.max(game.day+1,postDay('final')) : game.day+3;
            openSeries(season,`${series.league}-final`,series.league,'CSファイナル',lead[0],series.winner,finalDay,extra?2:1,extra?5:4,extra?7:6);
        } else if (series.stage === 'CSファイナル') {
            season.leagueChampions[series.league] = series.winner;
        } else {
            season.champion = series.winner;
            season.stage = 'complete';
        }
    }

    function advanceSchedule(season) {
        season.fixtures.sort((a,b) => a.day-b.day || a.id.localeCompare(b.id));
        const next = fixture(season);
        if (next) { season.day = next.day; return; }
        const nextDay = Math.max(season.day,...season.fixtures.map(game => game.day)) + 4;
        if (season.stage === 'regular') {
            season.stage = 'cs';
            const firstDay = season.realSchedule ? Math.max(nextDay-3,postDay('first')) : nextDay;
            for (const league of ['CL','PL']) {
                const ranked = rank(season,league);
                openSeries(season,`${league}-first`,league,'CSファースト',ranked[1][0],ranked[2][0],firstDay);
            }
        } else if (season.stage === 'cs' && season.leagueChampions.CL && season.leagueChampions.PL) {
            season.stage = 'japan';
            const japanDay = season.realSchedule ? Math.max(nextDay-3,postDay('japan')) : nextDay;
            openSeries(season,'japan','日本','日本シリーズ',season.leagueChampions.CL,season.leagueChampions.PL,japanDay,0,4,Infinity);
            season.series.japan.max = null;
        }
        const dated = fixture(season);
        if (dated) season.day = dated.day;
    }

    function pitchedRest(row,innings,started,batters) {
        const stats = extractPitcherStats(row);
        const stamina = Number(stats.S);
        const rest = Math.max(started ? 4 : 0,Number(stats.I) || 0);
        if (!started && batters <= 1) return 0;
        if (innings <= stamina/3) return Math.floor(rest/3*2)/2;
        if (innings <= stamina/2) return Math.floor(rest/2*2)/2;
        if (innings < stamina) return Math.max(0,rest-(stamina-innings)*.5);
        return rest + Math.max(0,innings-stamina*(started?2:1));
    }

    function updateSavedPitching(season,data) {
        const legacy=new Map(data.filter(row=>isPitcher(row) && season.pitching[idOf(row)] &&
            !season.pitching[idOf(row)].countedOuts).map(row=>[idOf(row),row]));
        if (!legacy.size) return;
        const appearances=new Map();
        for (const game of season.fixtures) {
            for (const pitcher of season.reports?.[game.id]?.pitchers||[]) {
                const row=legacy.get(pitcher.id);
                if (!row || !Number.isFinite(pitcher.outs)) continue;
                const prev=season.pitching[pitcher.id];
                if (game.day>prev.day || game.day<=prev.day-prev.chain) continue;
                if (!appearances.has(pitcher.id)) appearances.set(pitcher.id,[]);
                appearances.get(pitcher.id).push({...pitcher,day:game.day});
            }
        }
        for (const [id,games] of appearances) {
            const prev=season.pitching[id];
            const latest=games.find(game=>game.day===prev.day);
            if (!latest || games.length!==prev.chain) continue;
            prev.innings=games.reduce((outs,game)=>outs+game.outs,0)/3;
            // Older reports did not store batters faced. Preserve an existing one-batter rest allowance.
            const batters=prev.rest<=prev.penalty ? 1 : 2;
            prev.rest=pitchedRest(legacy.get(id),prev.innings,latest.started,batters)+prev.penalty;
            prev.countedOuts=true;
        }
    }

    function readyPitcher(season,row,day) {
        const prev = season.pitching[idOf(row)];
        if (!prev) return {adjust:real(row) ? .3 : 0, previousInnings:0, penalty:0};
        if (row._anonymous) return {adjust:0,previousInnings:0,penalty:0};
        const rest = day-prev.day-1-Math.max(0,Math.min(day,season.injuries[idOf(row)]?.until || 0)-Math.max(prev.day+1,season.injuries[idOf(row)]?.from || 0));
        const short = Number((prev.rest-rest).toFixed(1));
        if (short>1) return null;
        return {adjust:short===1?-.3:short<=-1.5?.3:0,previousInnings:rest===0?prev.innings:0,penalty:short>0&&rest>0?.5:short>0&&prev.chain===1?.5:0};
    }

    function available(season,row,day) {
        const id=idOf(row);
        return !usageExhausted(season,row) && (season.injuries[id]?.until || 0) <= day &&
            (!isPitcher(row) || readyPitcher(season,row,day));
    }

    let defaultAnonymousCards;
    function anonymous(data,team,role,number) {
        const ids = {P:[501,502],C:[503,504],IF:[505,506],OF:[507,508]};
        const template = ids[role][number%2];
        let source = data.find(row => Number(row.Index) === template);
        if (!source) {
            defaultAnonymousCards ??= parseCSV(new TextDecoder('shift-jis').decode(
                Uint8Array.from(atob(PFB_DEFAULT_CSV_BASE64), value=>value.charCodeAt(0))))
                .filter(row=>Number(row.Index)>=501&&Number(row.Index)<=508);
            source=defaultAnonymousCards.find(row=>Number(row.Index)===template);
        }
        const id=`${team}/${role}/${number+1}`;
        const row={...source,Index:id,'チーム':team,_anonymous:'1',_seasonId:id};
        const order = role === 'P' ? number : number * 3 + {C:0,IF:1,OF:2}[role];
        const name = ['一郎','次郎','三郎','四郎','五郎','六郎','七郎','八郎','九郎','十郎','十一郎','十二郎'][order] || `${order+1}郎`;
        row['氏名'] = (role === 'P' ? '球' : '無名') + name;
        if (role === 'P' && !starterStamina(row)) row['スタミナ'] = '5';
        if (role === 'OF' && ![1,2,3,4,5,6,7].some(i => row[DEF_COL(i)]?.startsWith('OF='))) {
            row[DEF_COL(2)] = 'OF=2';
        }
        if (role === 'IF') {
            for (const [index,pos] of ['1B','2B','3B','SS'].entries()) row[DEF_COL(index+1)] = pos+'=2';
        }
        return row;
    }

    function yesterdayStarter(season,team,day) {
        if (team===season.team && season.lastRoster?.day===day-1) return season.lastRoster.starter;
        // Older saves already record the starter in each official game's report.
        const game=season.fixtures.find(f=>f.day===day-1 && f.result && (f.away===team || f.home===team));
        return game && season.reports?.[game.id]?.pitchers.find(p=>p.team===team && p.started)?.id;
    }

    function starterStamina(row) {
        return Number(extractPitcherStats(row).S)>=5;
    }

    function rankStarters(rows) {
        return rows.filter(row=>isPitcher(row) && starterStamina(row)).sort((a,b)=>
            Number(extractPitcherStats(b).S)-Number(extractPitcherStats(a).S) ||
            Number(Boolean(a._anonymous))-Number(Boolean(b._anonymous)));
    }

    function rememberRoster(season,day,{selected,lineup,starter,positions}) {
        season.lastRoster={day,selected:selected.map(idOf),lineup:lineup.map(idOf),starter:idOf(starter),
            positions:Object.fromEntries(Object.entries(positions).map(([pos,row])=>[pos,idOf(row)]))};
    }

    function namedRoster(season,data,team,day,scheduledGame=null,forSchedule=false) {
        const restingStarter=yesterdayStarter(season,team,day);
        const registered=scheduledGame?.starter;
        const reserved=new Set(scheduledGame&&!forSchedule ? season.fixtures
            .filter(game=>game.day>=day&&game.id!==scheduledGame.id&&!game.result&&!game.cancelled&&!game.skipped&&
                (game.away===team||game.home===team))
            .map(game=>game.starter).filter(id=>id&&id!==registered) : []);
        const regular=data.filter(row=>real(row)&&row['チーム']===team&&idOf(row)!==restingStarter&&
                !reserved.has(idOf(row))&&available(season,row,day))
            .sort((a,b)=>Number(b['試合数'])-Number(a['試合数']));
        const replacements=Object.entries({C:2,IF:5,OF:4,P:11}).flatMap(([role,count])=>
            Array.from({length:count},(_,number)=>anonymous(data,team,role,number)))
            .filter(row=>idOf(row)!==restingStarter&&!reserved.has(idOf(row))&&available(season,row,day));
        const pool=[...regular,...replacements];
        const bats=regular.filter(row=>!isPitcher(row));
        const pits=regular.filter(isPitcher);
        const replacementBats=replacements.filter(row=>!isPitcher(row));
        const starterCandidates=rankStarters(pool).filter(row=>{
            const form=readyPitcher(season,row,day);
            return form && form.previousInnings===0 && form.adjust>=0 && form.penalty===0;
        });
        const listed=starterCandidates.find(row=>idOf(row)===registered);
        const starter=listed || starterCandidates[0] || null;
        const starterUnavailable=Boolean(registered&&!listed);
        const registeredName=[...data,...replacements].find(row=>row['チーム']===team&&idOf(row)===registered);
        const previous=team===season.team ? season.lastRoster : null;
        const byId=new Map(pool.map(row=>[idOf(row),row]));
        const warnings=[];
        if (starterUnavailable) {
            const name=registeredName ? displayName(registeredName) : '登録した投手';
            warnings.push(`予定先発の${name}は登板できません。先発を選び直してください。`);
        }
        if (!starterCandidates.length) warnings.push('登板可能な先発投手がいません。');
        if (bats.length+replacementBats.length<9) warnings.push('打順に入れる野手が9人いません。');

        let lineup,positions,selected;
        if (previous) {
            const missing=[];
            lineup=previous.lineup.map((id,index)=>{
                const row=byId.get(id);
                if (!row) missing.push(index+1);
                return row||null;
            });
            positions=Object.fromEntries(Object.entries(previous.positions||{})
                .map(([pos,id])=>[pos,byId.get(id)]).filter(([,row])=>row&&lineup.includes(row)));
            for (const place of missing) {
                const slot = place - 1;
                const old = previous.lineup[slot];
                const position = FIELD_POSITIONS.find(pos=>previous.positions?.[pos] === old);
                const replacement = replacementBats.find(row=>!lineup.includes(row) &&
                    (!position || fieldCard(row,position).rating > 0));
                if (!replacement) continue;
                lineup[slot] = replacement;
                if (position) positions[position] = replacement;
            }
            positions = assignFieldPositions(lineup,positions);
            selected=[...new Set([starter,...lineup,...previous.selected.map(id=>byId.get(id))].filter(Boolean))].slice(0,25);
            const removed = previous.selected.map(id=>data.find(row=>idOf(row)===id))
                .filter(row=>row && usageExhausted(season,row));
            for (const player of removed) {
                if (selected.length >= previous.selected.length || selected.length >= 25) break;
                const replacement = replacements.find(row=>!selected.includes(row) && isPitcher(row)===isPitcher(player));
                if (replacement) selected.push(replacement);
            }
        } else {
            positions=assignFieldPositions(bats,{}, {allowUnqualified:false});
            positions=assignFieldPositions([...bats,...replacementBats],positions,{allowUnqualified:false});
            const vacant=FIELD_POSITIONS.filter(pos=>!positions[pos]);
            if (vacant.length) warnings.push(`守備に入れる野手が足りません（${vacant.map(pos=>FNAME[pos]).join('・')}）。`);
            const fielders=Object.values(positions);
            const lineupPool=[...bats,...replacementBats];
            const dh=lineupPool.find(row=>!fielders.includes(row));
            lineup=lineupPool.filter(row=>fielders.includes(row)||row===dh);
            const reserves=[...bats,...replacementBats].filter(row=>!lineup.includes(row)).slice(0,14-lineup.length);
            const bullpen=[...pits, ...replacements.filter(isPitcher)].filter(row=>row!==starter).slice(0,10);
            selected=[...lineup,...reserves,starter,...bullpen].filter(Boolean).slice(0,25);
            selected.push(...bats.filter(row=>!selected.includes(row)).slice(0,25-selected.length));
        }
        const profile=PROFILES[season.clubs[leagueOf(team)].indexOf(team)%PROFILES.length];
        return {pool,selected,lineup,positions,starter,starterCandidates,profile,starterUnavailable,warnings,
            registeredName:registeredName?displayName(registeredName):'',fixedStarter:Boolean(listed),restored:Boolean(previous)};
    }

    // Unattended fixtures between other clubs use the league's existing replacement players.
    function roster(season,data,team,day) {
        const pool=data.filter(row=>row['チーム']===team&&available(season,row,day))
            .sort((a,b)=>Number(b['試合数'])-Number(a['試合数']));
        const names=new Map();
        function add(role) {
            const number=names.get(role)||0;
            names.set(role,number+1);
            return anonymous(data,team,role,number);
        }
        const bats=pool.filter(row=>!isPitcher(row));
        const pits=pool.filter(isPitcher);
        const selected=[];
        const positions={};
        for (const pos of FIELD_POSITIONS) {
            const role=pos==='C'?'C':OUTFIELD.includes(pos)?'OF':'IF';
            const qualified=bats.filter(row=>!selected.includes(row)&&fieldCard(row,pos).rating>0);
            const pick=qualified.find(row=>fieldCard(row,pos).preference===3)||qualified[0]||add(role);
            if (!bats.includes(pick)) bats.push(pick);
            positions[pos]=pick;
            selected.push(pick);
        }
        while (bats.length<14) bats.push(add(bats.length===13?'C':'IF'));
        while (pits.length<11) pits.push(add('P'));
        if (!pits.some(starterStamina)) pits.push(add('P'));
        const ranked = rankStarters(pits);
        const starter = ranked.find(row=>real(row)&&(readyPitcher(season,row,day)?.previousInnings||0)===0) ||
            ranked.find(real) || ranked[0];
        const chosenBats=[...selected,...bats.filter(row=>!selected.includes(row))].slice(0,14);
        const chosenPits=[starter,...pits.filter(row=>row!==starter)].slice(0,11);
        const profile=PROFILES[season.clubs[leagueOf(team)].indexOf(team)%PROFILES.length];
        const lineup=chosenBats.slice(0,9).sort((a,b)=>Number(b['試合数'])-Number(a['試合数'])||
            (profile.attack===2 ? Number(getVal(b.HR,2))-Number(getVal(a.HR,2)) : 0));
        return {selected:[...chosenBats,...chosenPits],lineup,starter,positions,profile};
    }

    function newGame(season,data,game,rosters,decide) {
        const teams=[game.away,game.home];
        const ownGame=teams.includes(season.team);
        const selected=rosters || teams.map(team=>ownGame
            ? namedRoster(season,data,team,game.day,team===season.team?game:null)
            : roster(season,data,team,game.day));
        if (ownGame&&!rosters) {
            const plan=selected[teams.indexOf(season.team)];
            if (plan.warnings.length||plan.selected.length>25) {
                throw new Error([...plan.warnings, '「次の試合へ」で選手を確認し、編成してください。'].join(' '));
            }
        }
        for (const team of selected) {
            if (team.selected.some(row=>usageExhausted(season,row))) {
                throw new Error('打数・投球回の上限に達した選手が登録されています。編成を選び直してください。');
            }
            team.pitchForms = Object.fromEntries(team.selected.filter(isPitcher)
                .map(row => [idOf(row),readyPitcher(season,row,game.day)]));
        }
        if (decide) {
            for (const [side, plan] of selected.entries()) {
                const opponent = selected[1-side];
                const row = opponent.starter;
                const stats = extractPitcherStats(row);
                const adjustment = opponent.pitchForms[idOf(row)]?.adjust || 0;
                const starter = {
                    row,arm:row['利き腕'] || '',G:Math.round(Number(stats.G ?? 2)+adjustment),
                    C:clampGrade(Math.round(Number(stats.C ?? 2)+adjustment)),
                    K:Number(stats.K ?? 2),HR_mod:stats.HR || '-',
                };
                const order = managerBattingOrder(plan.lineup,starter,opponent.positions);
                const options = [order[2],order[4]].map(({obp,slg}) =>
                    [Math.round(obp*100),Math.round(slg*100)]);
                const pick = decide({side,kind:'lineup',context:['role-order',3,clampGrade(starter.G)],
                    options,preferred:0});
                if (pick===1) [order[2],order[4]] = [order[4],order[2]];
                plan.lineup = order.map(({batter})=>batter);
            }
        }
        // 2026年はセ・リーグの球場（交流戦・CS・日本シリーズを含む）だけDHなし
        const g=new Game(game.away,data,game.home,selected,DOMES.has(suffix(game.home)),season.realSchedule&&leagueOf(game.home)==='CL');
        g.seasonMatch={id:game.id,day:game.day,phase:game.phase,noDraw:Boolean(game.noDraw),date:dayText(game.day),label:game.label || LEAGUES[game.league].name};
        g.longInjuries=season.longInjuries;
        g.humanSide=[game.away,game.home].indexOf(season.team);
        g.profiles=selected.map(team=>team.profile);
        for (let side=0;side<2;side++) {
            const lineup=g.lineups[side];
            g.positions[side]=selected[side].positions || assignFieldPositions(lineup);
        }
        return g;
    }

    const BAT_COLUMNS={pa:'PA',ab:'AB',h:'H',hr:'HR',bb:'BB',k:'SO',doubles:'2B',triples:'3B',hbp:'HBP',
        sh:'SH',sf:'SF',r:'R',rbi:'RBI',sb:'SB',cs:'CS'};
    function collectStats(season,game,g,report) {
        const ledger=game.phase==='regular'?season.stats:season.postStats;
        const ownRows=new Map([...g.lineups.flat(),...g.benches.flat(),...g.removed,...g.pitchers.flat().map(p=>p.row)]
            .map(row=>[idOf(row),row]));
        const used=[...new Set([...g.appearances,...report.pitchers.map(p=>p.id)])];
        for (const id of used) {
            const player=ownRows.get(id);
            if(!player)continue;
            const total=ledger[id] ||= statLine();
            total.G++;
            season.usage[id]=(season.usage[id]||0)+1;
            season.playerInfo[id]={name:rowName(player),team:player['チーム'],anonymous:Boolean(player._anonymous)};
            for (const [stat,column] of Object.entries(BAT_COLUMNS)) total[column]+=g.matchStats[id]?.[stat]||0;
        }
        for (const pitcher of report.pitchers) {
            const total=ledger[pitcher.id] ||= statLine();
            total.PG++;
            total.GS+=Number(pitcher.started);
            const arm=g.pitchers.flat().find(p=>String(p.row.Index)===pitcher.id);
            total.BF+=arm?.facedBatters || 0;
            for (const [key,column] of Object.entries({outs:'IP',h:'PH',bb:'PBB',hbp:'PHBP',k:'PK',r:'PR',w:'W',l:'L',sv:'SV'})) {
                total[column]+=pitcher[key]||0;
            }
        }
    }

    function simulate(g, decide) {
        if (!decide) return simulateGame(g);
        g.trainingAdvance = moves => {
            if (g.scores[g.batSide]-g.scores[g.defSide]>=LARGE_LEAD) return 0;
            const nextBatter = g.lineup[(g.batIdx[g.batSide]+1)%g.lineup.length];
            const threshold = matchupHitPercent(g, nextBatter, true);
            const options = [{index:0, label:['keep']}];
            for (const [index, move] of moves.entries()) {
                if (move && move.success > threshold) {
                    options.push({index, label:['advance', move.success, move.destinations]});
                }
            }
            const best = options.slice(1).sort((a,b)=>b.label[1]-a.label[1])[0];
            return learnedChoice(g, decide, g.batSide, 'advance', options, best, threshold).index;
        };
        try {
            return simulateGame(g, decide);
        } finally {
            delete g.trainingAdvance;
        }
    }

    function simulateGame(g, decide) {
        g.isAuto=true;
        for(let step=0;step<1800&&!g.gameOver&&!g.called;step++){
            if(g.plateComplete)g.preparePlate();
            g.autoPitChange();
            if(g.called)break;
            g.beginPitchingInning();
            const profile=g.profiles[g.defSide];
            const lead=g.scores[g.defSide]-g.scores[g.batSide];
            if (decide) {
                simulateDecisions(g, decide, lead);
            } else {
                if(g.canReplacePitcher()||g.earlyKnockout()){
                    const next=g.cpuReliever();
                    if(next)g.replacePitcher(next);
                }
                if(g.inning===8 && g.outs===0 && profile.lateDefense && lead>0 && g.fielderChangeInning!==g.inning){
                    improveDefense(g);
                    g.fielderChangeInning=g.inning;
                }
                const attack=g.profiles[g.batSide];
                if(!g.offenseLocked && !g.stealAttempted && !g.buntContinuation && g.inning>=attack.pinch && lead>=0 && lead<=3){
                    const power=row=>getVal(row['1H'],g.pitcher.G);
                    const best=g.bench.findIndex(row=>power(row)>=power(g.batter)+8);
                    if(best>=0){g.substitute(g.batSide,g.batIdx[g.batSide],best);g.offenseLocked=true}
                }
                g.isForward=Boolean(g.bases[2]&&g.outs<2&&g.inning>=6&&Math.abs(lead)<=1);
                g.isCautious=!g.isForward&&Boolean(g.bases[0]&&!g.bases[1]&&Number(g.bases[0].S2)>=82&&g.pitcher.G>0);
                const steal=g.stealGroups().find(group=>group.length===1&&group[0].from===0&&
                    Number(group[0].runner.S2)+g.catcherT()>=72);
                if(steal && lead<=1 && lead>=-1 && attack.attack>0 && d10()<=2){
                    g.stealAttempted=true;
                    g.runSteal(steal);
                }else if(!g.buntContinuation&&g.canBunt(false)&&g.outs===0&&g.inning>=7&&lead>=0&&lead<=1&&attack.attack<2){
                    g.processAtBat('bunt');
                }else if(g.canEndRun()&&g.bases[0]&&Number(g.bases[0].S2)>=75&&g.outs<2&&attack.attack>0&&d10()===1){
                    g.processAtBat('hit',g.isForward,true);
                }else g.processAtBat('hit');
            }
            g.checkSecondBase();
            if(g.outs>=3) advanceHalf(g);
        }
        if(!g.gameOver&&!g.called)throw new Error('自動試合を最後まで処理できませんでした。');
        saveHalfScore(g);
        return g;
    }

    function chartHitPercent(batter, pitcher, outs, bases) {
        let hits = 0;
        for (let roll = 1; roll <= 100; roll++) {
            const event = resolveAtBat(batter,pitcher,outs,bases,roll)[2];
            if (/^(1H[*+]?|2H\+?|3H|HR)$/.test(event)) hits++;
        }
        return hits;
    }

    function buntSuccessPercent(batter, isSqueeze, strength) {
        if (strength <= 0) return 0;
        let successful = 0;
        for (let roll = 1; roll <= 100; roll++) {
            const result = resolveBunt(batter,isSqueeze,strength,roll)[2];
            // The automatic fielding choice takes the out at first on FC.
            if (['HIT','SAC','FC'].includes(result)) successful++;
        }
        return successful;
    }

    function startingBattingProfile(batter, starter, opponentPositions) {
        const pitcher = {...starter, G:clampGrade(starter.G+Number(leftMatchup(starter,batter)))};
        const bases = [{},null,null];
        const totalBasesByHit = {'1H':1,'1H*':1,'1H+':1,'2H':2,'2H+':2,'3H':3,'HR':4};
        let hits = 0, walks = 0, totalBases = 0, doublePlays = 0;
        for (let roll = 1; roll <= 100; roll++) {
            const event = resolveAtBat(batter,pitcher,0,bases,roll)[2];
            const basesOnHit = totalBasesByHit[event];
            if (basesOnHit) {
                hits++;
                totalBases += basesOnHit;
            } else if (event==='BB') {
                walks++;
            } else if (event==='GENERIC') {
                const [type,position] = table5(roll%10,Math.floor(roll/10)%10);
                if (type!=='G') continue;
                const rating = fieldCard(position==='P' ? pitcher.row : opponentPositions[position],position).rating;
                for (let fieldingRoll = 1; fieldingRoll <= 10; fieldingRoll++) {
                    const ball = resolveGrounder(position,rating,bases,batter,batter['走'],0,false,false,fieldingRoll);
                    if (ball.outs===2) doublePlays++;
                }
            }
        }
        const target = {runner:batter,from:0};
        const steal = stealProbabilities([target],target,pitcher,fieldCard(opponentPositions.C,'C').throwing,{}).success;
        const obp = (hits+walks)/100;
        const avg = hits/Math.max(1,100-walks);
        const slg = totalBases/Math.max(1,100-walks);
        const bunt = Number(batter['バント']) || 0;
        return {batter, obp, avg, slg, ops:obp+slg, walks, steal, doublePlays,
            bunt, buntSuccess:buntSuccessPercent(batter,false,bunt)};
    }

    function managerBattingOrder(lineup, starter, opponentPositions) {
        const profiles = lineup.map(batter=>startingBattingProfile(batter,starter,opponentPositions));
        const byOnBase = (a,b) => b.obp-a.obp;
        const leadoff = [...profiles].sort((a,b)=>b.obp*b.steal-a.obp*a.steal || byOnBase(a,b))[0];
        const remaining = profiles.filter(profile=>profile!==leadoff);
        const secondRank = candidate => remaining.reduce((score,other)=>score+
            Number(other.walks>candidate.walks) + Number(other.doublePlays<candidate.doublePlays),0);
        const bestBunt = Math.max(...remaining.map(profile=>profile.buntSuccess));
        // One card strength step changes the bunt chart by ten D100 faces.
        const secondCandidates = bestBunt ? remaining.filter(profile=>profile.buntSuccess>0 &&
            profile.buntSuccess>=bestBunt-10) : remaining;
        const second = [...secondCandidates].sort((a,b)=>secondRank(a)-secondRank(b) ||
            b.buntSuccess-a.buntSuccess || byOnBase(a,b))[0];
        const middle = remaining.filter(profile=>profile!==second)
            .sort((a,b)=>b.ops-a.ops || b.slg-a.slg).slice(0,3);
        const cleanup = [...middle].sort((a,b)=>b.slg-a.slg || byOnBase(a,b))[0];
        const [third,fifth] = middle.filter(profile=>profile!==cleanup).sort(byOnBase);
        const bottom = remaining.filter(profile=>profile!==second && !middle.includes(profile))
            .sort((a,b)=>b.avg-a.avg || byOnBase(a,b));
        return [leadoff,second,third,cleanup,fifth,...bottom];
    }

    function matchupPitchCard(g, batter, nextPlate = false, tactics = {}) {
        const pitcher = g.pitcher;
        const projected = nextPlate ? {
            arm:pitcher.arm, isRelief:pitcher.isRelief, facedBatters:pitcher.facedBatters+1,
        } : pitcher;
        const situation = nextPlate ? {
            bases:g.bases, isCautious:false, isSqueezeCautious:false,
        } : g;
        const {tempG,tempC} = swingPitchModifiers(situation,batter,projected,tactics);
        return {
            G:effectivePitchGrade(pitcher.baseG+tempG,pitcher.fatigued,pitcher.shock),
            C:effectivePitchGrade(pitcher.baseC+tempC,pitcher.fatigued,pitcher.shock),
            K:pitcher.K, HR_mod:pitcher.HR_mod,
        };
    }

    function matchupHitPercent(g, batter, nextPlate = false, tactics = {}) {
        return chartHitPercent(batter,matchupPitchCard(g,batter,nextPlate,tactics),g.outs,g.bases);
    }

    function swingOutlook(g, endRun = false) {
        const batter = g.batter;
        const pitcher = matchupPitchCard(g,batter,false,{endRun});
        const defense = g.defense();
        const outlook = {hits:0, advance:0, score:0, runnerOut:0};
        const hasRunner = g.bases.some(Boolean);
        const running = endRun && g.outs < 2 ? g.bases.slice(0,2)
            .flatMap((runner,from)=>runner ? [{runner,from}] : []) : [];
        const forcedSteal = running.length ? stealProbabilities(running,running.at(-1),
            {...pitcher,arm:g.pitcher.arm},g.catcherT(),g.stealConditions({forced:true,bonus:-20})).afterStart/100 : 0;
        const tally = (bases,runs,weight,inningContinues = true) => {
            if (g.bases.filter(runner=>runner && !bases.includes(runner)).length>runs) outlook.runnerOut += weight;
            if (!inningContinues) return;
            if (runs) outlook.score += weight;
            if (runs || g.bases.some((runner,pos)=>runner && bases.indexOf(runner)>pos)) {
                outlook.advance += weight;
            }
        };
        for (let roll = 1; roll <= 100; roll++) {
            let event = resolveAtBat(batter,pitcher,g.outs,g.bases,roll)[2];
            if (/^(1H[*+]?|2H\+?|3H|HR)$/.test(event)) outlook.hits++;
            if (!hasRunner) continue;
            if (event==='SF') {
                outlook.score++;
                outlook.advance++;
                continue;
            }
            if (endRun) {
                if (event==='2H') event='2H+';
                else if (event==='1H' || event==='1H+') event='1H*';
            }
            const play = advanceForHit(event,g.bases,batter);
            if (play) {
                tally(play[0],play[1],1);
                continue;
            }
            if (event==='K' && running.length) {
                outlook.advance += forcedSteal;
                outlook.runnerOut += 1-forcedSteal;
            }
            if (event!=='GENERIC') continue;
            const [type,position] = table5(roll%10,Math.floor(roll/10)%10);
            if (type!=='G') {
                if (type==='F' && position==='SS' && running.length) outlook.runnerOut++;
                continue;
            }
            for (let fieldingRoll = 1; fieldingRoll <= 10; fieldingRoll++) {
                const result = resolveGrounder(position,defense[position],g.bases,batter,batter['走'],
                    g.outs,g.isForward,endRun,fieldingRoll);
                tally(result.bases,result.runs,.1,g.outs+result.outs<3);
            }
        }
        outlook.advance = Math.round(outlook.advance*10)/10;
        outlook.score = Math.round(outlook.score*10)/10;
        outlook.runnerOut = Math.round(outlook.runnerOut*10)/10;
        return outlook;
    }

    function learnedChoice(g, decide, side, kind, options, preferred, hitChance, details = []) {
        if (options.length === 1) return options[0];
        const lead = g.scores[g.defSide]-g.scores[g.batSide];
        const context = [g.inning, g.outs, g.bases.map(Boolean), lead,
            g.pitcher.G, Boolean(g.pitcher.fatigued), g.pitcher.shock || 0];
        if (kind === 'pitcher') {
            context.push(Math.max(-2, Math.min(3, g.pitcher.staminaRemaining)),
                battingHand(g.batter), g.pitcher.C, g.pitcher.K, g.pitcher.HR_mod,
                leftMatchup(g.pitcher,g.batter), 'matchup-guard');
        }
        if (hitChance !== undefined) context.push(Math.floor(hitChance/5));
        if (['play','advance','fielding'].includes(kind)) context.push(g.profiles?.[side]?.formation || 'balanced');
        context.push(...details);
        const pick = decide({side, kind, context, scores:[...g.scores],
            options:options.map(option=>option.label), preferred:preferred ? options.indexOf(preferred) : 0});
        if (!Number.isInteger(pick) || !options[pick]) throw new Error('Invalid PFB decision');
        return options[pick];
    }

    function considerIntentionalWalk(g, decide, lead) {
        if (lead > 0 || g.managerWalkChecked || g.stealAttempted || g.buntContinuation) return false;
        g.managerWalkChecked = true;
        if (g.bases[0] || !(g.bases[1] || g.bases[2])) return false;

        const spot = g.batIdx[g.batSide];
        const nextSpot = (spot+1)%g.lineup.length;
        const batterHitChance = matchupHitPercent(g,g.batter);
        const nextHitChance = matchupHitPercent(g,g.lineup[nextSpot],true);
        const options = [{label:['keep']}, {label:['walk']}];
        const fourSpotWithDoublePlay = spot === 3 && g.outs === 1 && Boolean(g.bases[1]);
        const weakerNextBatter = g.outs < 2 && Math.abs(lead) <= 1 && nextHitChance < batterHitChance;
        const preferred = fourSpotWithDoublePlay || (spot === 3 && weakerNextBatter)
            ? options[1] : options[0];
        const choice = learnedChoice(g,decide,g.defSide,'intentional_walk',options,preferred,undefined,
            [spot+1,nextSpot+1,Math.floor(batterHitChance/5),Math.floor(nextHitChance/5)]);
        if (choice !== options[1]) return false;
        g.intentionallyWalkBatter();
        return true;
    }

    function chooseDefensiveAlignment(g, decide, lead) {
        const normal = {label:['keep']};
        const options = [normal];
        const forward = g.bases[2] && g.outs < 2 ? {label:['infield_in'], forward:true} : null;
        const pitcherAdvantage = g.pitcher.G + Number(g.pitcher.isRelief && !g.pitcher.facedBatters) +
            Number(leftMatchup(g.pitcher,g.batter));
        const possibleSteals = Math.abs(lead) <= 1 && pitcherAdvantage > 0
            ? g.stealGroups().filter(group=>group.some(({runner})=>runner['走']==='F'))
            : [];
        if (forward) options.push(forward);

        let stealThreat = false;
        if (possibleSteals.length) {
            const hitChance = matchupHitPercent(g,g.batter,false,{cautious:false,endRun:false});
            const catcher = g.catcherT();
            const normalConditions = g.stealConditions({cautious:false});
            const cautiousConditions = g.stealConditions({cautious:true});
            const chanceFor = (group,conditions) => Math.min(...group.map(target=>
                stealProbabilities(group,target,g.pitcher,catcher,conditions).success));
            stealThreat = possibleSteals.some(group=>{
                const chance = chanceFor(group,normalConditions);
                const guardedHitChance = matchupHitPercent(g,g.batter,false,{cautious:true,endRun:false});
                return chance >= STEAL_WATCH_PERCENT && chance > hitChance &&
                    chance-chanceFor(group,cautiousConditions) > Math.max(0,guardedHitChance-hitChance);
            });
        }
        const cautious = stealThreat ? {label:['hold_runner'], cautious:true} : null;
        if (cautious) options.push(cautious);
        const preferred = forward && Math.abs(lead) <= 1 ? forward : stealThreat ? cautious : normal;
        const chosen = learnedChoice(g,decide,g.defSide,'alignment',options,preferred,undefined,
            [g.bases.map(runner=>runner ? Math.floor(Number(runner.S2 || 0)/10) : null),g.catcherT(),stealThreat]);
        g.isForward = Boolean(chosen.forward);
        g.isCautious = Boolean(chosen.cautious);
    }

    function simulateDecisions(g, decide, lead) {
        const choose = (side, kind, options, preferred, hitChance) =>
            learnedChoice(g, decide, side, kind, options, preferred, hitChance);
        if (g.canReplacePitcher() || g.earlyKnockout()) {
            const next = g.cpuReliever();
            if (next) g.replacePitcher(next);
        }
        if (g.inning >= 5 && lead === 1 && g.fielderChangeInning !== g.inning) {
            const options = [{label:['keep']}];
            for (const [position, player] of Object.entries(g.defPositions)) {
                const slot = g.defLineup.indexOf(player);
                if (slot < 0) continue;
                for (const [index, reserve] of g.defBench.entries()) {
                    if (!suitedToFieldPosition(reserve, position)) continue;
                    const current = fieldCard(player,position).rating;
                    const gain = fieldCard(reserve,position).rating-current;
                    if (gain <= 0) continue;
                    options.push({slot, index, gain, label:['field', position, current, gain]});
                }
            }
            const improvement = options.slice(1).sort((a,b)=>b.gain-a.gain)[0];
            const {slot, index} = choose(g.defSide, 'fielding', options, improvement);
            if (slot !== undefined) {
                g.substitute(g.defSide, slot, index, '守備固め');
                g.fielderChangeInning = g.inning;
            }
        }
        if (considerIntentionalWalk(g,decide,lead)) return;
        if (lead > -LARGE_LEAD && !g.offenseLocked && !g.buntContinuation && !g.stealAttempted) {
            const atBat = player => matchupHitPercent(g,player);
            const currentHit = atBat(g.batter);
            const options = [{label:['keep',currentHit]}];
            for (const [index, reserve] of g.bench.entries()) {
                if (lead >= 0) {
                    const improvedHit = atBat(reserve);
                    if (improvedHit >= currentHit + 4) options.push({index,label:['hit',improvedHit]});
                }
                if (g.inning >= 8 && lead === 1) {
                    for (const [base, runner] of g.bases.entries()) {
                        if (!runner || !g.lineup.includes(runner)) continue;
                        options.push({index, base, runner, label:['run', base, runner.S2, reserve.S2]});
                    }
                }
            }
            const {index, base, runner} = learnedChoice(g,decide,g.batSide,'substitution',options,undefined,currentHit,['hit-improvement']);
            if (index !== undefined && base === undefined) {
                g.substitute(g.batSide, g.batIdx[g.batSide], index, '代打');
                g.offenseLocked = true;
            } else if (runner) {
                g.substitute(g.batSide, g.lineup.indexOf(runner), index, '代走');
                g.stealBlocked.delete(runner);
                g.offenseLocked = true;
            }
        }
        if (lead>=LARGE_LEAD) {
            g.isForward = g.isCautious = false;
        } else {
            chooseDefensiveAlignment(g,decide,lead);
        }
        if (lead<=-LARGE_LEAD) {
            g.processAtBat('hit');
            return;
        }
        const swing = swingOutlook(g);
        const options = [{move:'hit', label:['hit',swing.hits,swing.advance,swing.score]}];

        let endRun, bunt, squeeze;
        if (g.canEndRun()) {
            const outlook = swingOutlook(g,true);
            endRun = {move:'end_run', outlook, label:['end_run',outlook.advance,outlook.score]};
            options.push(endRun);
        }
        if (g.canBunt(false) && !g.buntContinuation?.squeeze) {
            const strength = g.buntStrength(false);
            const success = buntSuccessPercent(g.batter,false,strength);
            const nextBatter = g.lineup[(g.batIdx[g.batSide]+1)%g.lineup.length];
            const followUp = success*matchupHitPercent(g,nextBatter,true)/100;
            bunt = {move:'bunt', followUp, label:['bunt',strength,success,followUp]};
            options.push(bunt);
        }
        if (g.canBunt(true) && (!g.buntContinuation || g.buntContinuation.squeeze)) {
            const strength = g.buntStrength(true);
            const success = buntSuccessPercent(g.batter,true,strength);
            squeeze = {move:'squeeze', success, label:['squeeze',strength,success]};
            options.push(squeeze);
        }
        if (!g.stealAttempted && !g.buntContinuation) {
            const conditions = g.stealConditions();
            for (const group of g.stealGroups()) {
                const odds = group.map(target=>stealProbabilities(group,target,g.pitcher,g.catcherT(),conditions));
                const success = Math.min(...odds.map(chance=>chance.success));
                const caught = Math.max(...odds.map(chance=>chance.start-chance.success));
                if (success > swing.hits) {
                    options.push({group, value:success-caught, label:['steal',success,caught,group.map(({from})=>from)]});
                }
            }
        }
        const swingProgress = swing.advance-swing.runnerOut;
        const steal = options.filter(option=>option.group && option.value>swingProgress)
            .sort((a,b)=>b.value-a.value)[0];
        const tight = Math.abs(lead)<=1;
        const preferSqueeze = squeeze && tight && squeeze.success>swing.score;
        const preferBunt = bunt && (g.outs===0 || tight) && bunt.followUp>swing.hits;
        const preferEndRun = endRun && (g.bases[1] || g.bases[2]
            ? endRun.outlook.score>swing.score
            : endRun.outlook.hits>=swing.hits && endRun.outlook.advance-endRun.outlook.runnerOut>swingProgress) &&
            (g.outs===0 || tight || g.profiles?.[g.batSide]?.formation==='defense');
        const preferred = (preferSqueeze ? squeeze : null) || steal ||
            (preferBunt ? bunt : null) || (preferEndRun ? endRun : null);
        const bucket = value => value === undefined ? null : Math.floor(value/5);
        const probabilities = options.length>1 ? [
            bucket(swingProgress),bucket(swing.score),bucket(bunt?.followUp),bucket(squeeze?.success),
            bucket(endRun ? endRun.outlook.advance-endRun.outlook.runnerOut : undefined),bucket(steal?.value),
        ] : [];
        const {move, group} = learnedChoice(g,decide,g.batSide,'play',options,preferred,swing.hits,probabilities);
        if (group) {
            g.stealAttempted = true;
            g.runSteal(group);
        } else {
            if (move === 'end_run') g.processAtBat('hit',g.isForward,true);
            else g.processAtBat(move);
        }
    }

    function improveDefense(g) {
        for(const [pos,row] of Object.entries(g.defPositions)){
            const current=fieldCard(row,pos).rating;
            const better=g.defBench.findIndex(other=>fieldCard(other,pos).rating>=current+2);
            if(better>=0){g.substitute(g.defSide,g.defLineup.indexOf(row),better);return true}
        }
        return false;
    }

    function saveHalfScore(g) {
        if(g.innScores[g.batSide].length>=g.inning)return;
        const prior=g.innScores[g.batSide].reduce((n,score)=>n+(score||0),0);
        g.innScores[g.batSide][g.inning-1]=g.scores[g.batSide]-prior;
    }

    function advanceHalf(g) {
        saveHalfScore(g);
        g.endPitchingInning();
        g.outs=0;g.bases=[null,null,null];g.responsible=Object.create(null);g.stealBlocked.clear();
        g.endRunUsed=false;g.preparePlate();
        if(g.half===0){
            if(g.inning>=9&&g.scores[1]>g.scores[0])g.gameOver=true;
            else g.half=1;
        }else if(g.inning>=9&&(g.scores[0]!==g.scores[1]||g.inning>=12&&!g.seasonMatch?.noDraw)){
            g.gameOver=true;
        }else{g.half=0;g.inning++}
    }

    function applyResult(season,game,g) {
        if (game.result || game.cancelled) return;
        season.active=null;
        const report=PFBResults.record(g,{season:true,date:dayText(game.day),label:game.label||LEAGUES[game.league]?.name});
        const official=report.official;
        const rows=new Map([...g.lineups.flat(),...g.benches.flat(),...g.removed,...g.pitchers.flat().map(p=>p.row)].map(row=>[idOf(row),row]));
        for (const event of g.injuryEvents) {
            const row=rows.get(event.id);
            const info=row?{name:rowName(row),team:row['チーム']}:null;
            const eventText=info ? `${nameOf(info.team)} ${info.name}` : '';
            const details=event.kind==='shock' ? (event.permanent?'回復不能の一時ショック':'一時ショック') :
                event.days ? `${event.kind==='eject'?'出場停止':'負傷'}・${event.days}日` : event.kind==='eject'?'退場':'負傷退場';
            if (eventText) season.news.unshift({day:game.day,text:`${eventText}　${details}`});
            if (event.days) season.injuries[event.id]={from:game.day+1,until:game.day+event.days+1};
            if(event.long)season.longInjuries[event.id]=true;
        }
        if (!official) {
            game.cancelled=true;
            season.news.unshift({day:game.day,text:`${nameOf(game.away)}－${nameOf(game.home)}　試合不成立・振替`});
            let day=playDay(game.day+1);
            while (season.fixtures.some(f => !f.cancelled && (f.away===game.away || f.home===game.away || f.away===game.home || f.home===game.home) && f.day===day)) day=playDay(day+1);
            season.fixtures.push({...game,id:game.id+'r',day,cancelled:false});
            advanceSchedule(season);
            return;
        }
        game.result=[...g.scores];
        const [away,home]=game.result;
        if (game.phase==='regular') {
            for (const [team,runs,against] of [[game.away,away,home],[game.home,home,away]]) {
                const line=season.records[team] ||= standingsLine();
                line[runs>against?'w':runs<against?'l':'t']++;
                line.r+=runs; line.ra+=against;
                if (game.interleague) {
                    const inter=(season.interRecords ||= {})[team] ||= standingsLine();
                    inter[runs>against?'w':runs<against?'l':'t']++;
                    inter.r+=runs; inter.ra+=against;
                }
            }
        }
        collectStats(season,game,g,report);
        const totals=game.phase==='regular'?season.pitchTotals:season.postPitchTotals;
        PFBResults.addToTotals(totals,report);
        PFBResults.applyTotals(report,totals);
        season.reports[game.id]=report;
        const ledger=game.phase==='regular'?season.stats:season.postStats;
        for(const event of g.injuryEvents){
            if(event.kind==='shock'&&ledger[event.id])ledger[event.id].SHOCK++;
        }
        for (const pitcher of g.pitchers.flat().filter(p=>p.isUsed)) {
            const row=pitcher.row;
            const id=idOf(row);
            const previous=season.pitching[id];
            const consecutive=previous?.day===game.day-1;
            const innings=pitcher.outsPitched/3+(consecutive?previous.innings:0);
            const chain=consecutive?previous.chain+1:1;
            const penalty=(consecutive?previous.penalty:0)+(pitcher.form?.penalty || 0);
            season.pitching[id]={day:game.day,innings,chain,penalty,countedOuts:true,
                rest:pitchedRest(row,innings,pitcher.isStarter,pitcher.facedBatters)+penalty};
        }
        if (game.phase!=='regular') finishRound(season,game);
        season.news.unshift({day:game.day,fixture:game.id,text:`${game.label || LEAGUES[game.league].name}　${nameOf(game.away)} ${away}－${home} ${nameOf(game.home)}`});
        if (game.interleague && !season.interChampion && !season.fixtures.some(f => f.interleague && !f.result && !f.skipped && !f.cancelled)) {
            season.interChampion = interRank(season)[0][0];
            season.news.unshift({day:game.day,text:`${nameOf(season.interChampion)}が交流戦優勝`});
        }
        advanceSchedule(season);
    }

    return {VERSION,LEAGUES,PROFILES,COLUMN,teamsIn,nameOf,leagueOf,dayText,dateOf,idOf,usageLimit,usageExhausted,escape,rateText,percent,
        statLine,standingsLine,create,applyRealSchedule,interRank,rank,gb,fixture,applyResult,namedRoster,rememberRoster,starterStamina,rankStarters,updateSavedPitching,newGame,readyPitcher,available,DOMES,simulate,chartHitPercent,matchupHitPercent,managerBattingOrder,improveDefense,advanceHalf,saveHalfScore};
})();
