const PFBManager = (() => {
    const actionGroups = ['keep', 'relief', 'field', 'hit', 'run', 'bunt', 'squeeze',
        'steal', 'advance', 'end_run', 'walk', 'infield_in', 'hold_runner'];
    const offense = new Set(['substitution', 'play', 'advance']);
    const roster = new Set(['starter', 'lineup', 'formation']);
    const slotsPerGroup = 128;

    function choose({kind, context, options, preferred = 0}) {
        const rosterChoice = roster.has(kind);
        const phase = rosterChoice ? 'roster' : offense.has(kind) ? 'offense' : 'defense';
        const [inning, outs, bases, lead, grade, fatigued, shock, ...matchup] = context;
        const state = rosterChoice ? context : [Math.min(Math.floor((inning - 1) / 3), 3),
            outs, bases, Math.max(-2, Math.min(2, lead)), Math.max(0, Math.min(4, grade)),
            fatigued, shock, ...matchup];
        const values = PFBManagerValues[phase][JSON.stringify([kind, state])];
        if (!values) return preferred;

        let choice = preferred;
        let best = -Infinity;
        const groups = actionGroups.map(() => []);
        for (const [index, option] of options.entries()) {
            const group = rosterChoice ? 0 : actionGroups.indexOf(option[0]);
            if (group < 0) return preferred;
            groups[group].push({index, key: JSON.stringify(option)});
        }
        for (const [group, candidates] of groups.entries()) {
            if (candidates.length > slotsPerGroup) return preferred;
            if (actionGroups[group] !== 'relief') {
                candidates.sort((a, b) => a.key < b.key ? -1 : a.key > b.key ? 1 : 0);
            }
            for (const [rank, candidate] of candidates.entries()) {
                const value = values[group * slotsPerGroup + rank] ?? 0;
                if (value > best || (value === best && candidate.index === preferred)) {
                    best = value;
                    choice = candidate.index;
                }
            }
        }
        return choice;
    }

    return {choose};
})();
