export const meta = {
  name: 'pr-council',
  description: 'PR council: 3 reviewer souls, attack/defend on disputed findings, judge, Opus verifier per item',
  whenToUse: 'Only from the /pr-council skill, with args built by its Step 1',
  phases: [
    { title: 'Review', detail: 'breaker, ticket-owner, maintainer in parallel' },
    { title: 'Merge', detail: 'cluster duplicate findings' },
    { title: 'Fight', detail: 'attack + rebuttal on disputed clusters' },
    { title: 'Judge', detail: 'rubric, verdict, short comments', model: 'opus' },
    { title: 'Verify', detail: 'one verifier per item against the code', model: 'opus' },
  ],
}

const A = args || {}
const SOULS = ['breaker', 'ticket-owner', 'maintainer']
const SEV = { blocker: 0, major: 1, minor: 2, nit: 3 }
const MAX_DISPUTES = A.maxDisputes || 8

const where = `Code under review: worktree ${A.worktree}. Diff command: \`${A.diffCmd}\` (run it; add -- <path> to narrow). ` +
  `Untracked new files (local mode): ${JSON.stringify(A.untracked || [])}. Read any file in the worktree for context. Do NOT modify files, commit, push or post anything.`
const project = `Project context: read ${A.contextDir}/context.md (conventions, architecture, risky areas); commands are listed in ${A.contextDir}/project.json. ` +
  (A.mode === 'pr'
    ? `You may run a read-only check from it (typecheck, a single test file) inside the worktree if it settles a question; nothing that installs, builds, deploys or writes outside the worktree.`
    : `This is Max's live working copy: do NOT run any project commands (tests, lint, build, install). Read files and use git read commands only.`)
const change = `Change: ${A.prTitle || '(no title)'}\n${A.prUrl || '(local branch)'}\nDescription:\n${(A.prBody || '').slice(0, 6000)}\n\n` +
  `Diff stat:\n${A.diffStat || ''}\nChanged exported symbols:\n${(A.changedSymbols || []).join('\n') || '(none listed)'}\n\n` +
  `Requirements / ticket:\n${(A.requirementsText || '').slice(0, 12000) || '(none given)'}\n\n` +
  `Prior review threads (do not repeat points already raised and resolved; you may re-raise unresolved ones):\n${JSON.stringify(A.priorThreads || []).slice(0, 8000)}`

const FINDINGS = {
  type: 'object',
  properties: {
    verdict: { type: 'string', enum: ['approve', 'comment', 'request_changes'] },
    findings: {
      type: 'array',
      items: {
        type: 'object',
        properties: {
          file: { type: 'string' }, line: { type: 'integer' },
          claim: { type: 'string', description: 'one sentence: what is wrong' },
          scenario: { type: 'string', description: 'concrete input/state -> what goes wrong' },
          evidence: { type: 'string', description: 'code quoted or referenced with file:line' },
          severity: { type: 'string', enum: ['blocker', 'major', 'minor', 'nit'] },
          fix: { type: 'string' },
        },
        required: ['file', 'line', 'claim', 'scenario', 'evidence', 'severity'],
      },
    },
  },
  required: ['verdict', 'findings'],
}

// ---------- Review ----------
phase('Review')
const reviews = await parallel(SOULS.map(soul => () =>
  agent(
    `You are one of three independent reviewers on a PR council. Read your soul file first: ${A.soulsDir}/${soul}.md and follow it.\n` +
    `${project}\n${where}\n\n${change}\n\n` +
    `Line numbers refer to the NEW version of the file (right side of the diff) and must be on changed or adjacent lines when possible. ` +
    `Return your verdict and findings. An empty findings list is fine.`,
    { label: `review:${soul}`, phase: 'Review', schema: FINDINGS, model: 'sonnet' }
  ).then(r => r && { soul, ...r })
))
const present = reviews.filter(Boolean)
const soulsPresent = present.length
const all = present.flatMap(r => r.findings.map((f, i) => ({ id: `${r.soul}-${i + 1}`, soul: r.soul, ...f })))
log(`${soulsPresent} of 3 souls returned, ${all.length} findings`)

if (soulsPresent === 0) return { error: 'no reviewer returned', final: null }

// ---------- Merge ----------
phase('Merge')
let clusters = null
if (all.length) {
  const merged = await agent(
    `Cluster these code-review findings: findings that describe the same underlying problem (same root cause, possibly different lines) go into one cluster. ` +
    `Do not judge them, only group. Pick the clearest claim, the highest severity among members, and a representative file/line.\n\n${JSON.stringify(all)}`,
    {
      label: 'merge', phase: 'Merge', model: 'sonnet', effort: 'low',
      schema: {
        type: 'object',
        properties: {
          clusters: {
            type: 'array',
            items: {
              type: 'object',
              properties: {
                memberIds: { type: 'array', items: { type: 'string' } },
                claim: { type: 'string' }, file: { type: 'string' }, line: { type: 'integer' },
                severity: { type: 'string', enum: ['blocker', 'major', 'minor', 'nit'] },
              },
              required: ['memberIds', 'claim', 'file', 'line', 'severity'],
            },
          },
        },
        required: ['clusters'],
      },
    }
  )
  if (merged && merged.clusters) {
    const byId = Object.fromEntries(all.map(f => [f.id, f]))
    const used = new Set()
    clusters = merged.clusters.map(c => {
      const members = c.memberIds.map(id => byId[id]).filter(m => m && !used.has(m.id))
      members.forEach(m => used.add(m.id))
      return { claim: c.claim, file: c.file, line: c.line, severity: c.severity, members }
    }).filter(c => c.members.length)
    all.filter(f => !used.has(f.id)).forEach(f => clusters.push({ claim: f.claim, file: f.file, line: f.line, severity: f.severity, members: [f] }))
  }
}
if (!clusters) {
  clusters = all.map(f => ({ claim: f.claim, file: f.file, line: f.line, severity: f.severity, members: [f] }))
}
clusters = clusters.map((c, i) => ({ id: `C${i + 1}`, ...c, raisedBy: [...new Set(c.members.map(m => m.soul))] }))
log(`${clusters.length} clusters`)

// ---------- Fight ----------
phase('Fight')
if (soulsPresent === 1) log('only one soul returned: no attack/rebuttal, judge sees findings as raised')
const disputedAll = clusters.filter(c => c.raisedBy.length < soulsPresent).sort((a, b) => SEV[a.severity] - SEV[b.severity])
const disputed = disputedAll.slice(0, MAX_DISPUTES)
const skipped = disputedAll.slice(MAX_DISPUTES).map(c => c.id)
if (skipped.length) log(`${skipped.length} disputed clusters skipped (lowest severity): ${skipped.join(', ')}`)

const FIGHT = {
  type: 'object',
  properties: { holds: { type: 'boolean' }, argument: { type: 'string' }, evidence: { type: 'string' } },
  required: ['holds', 'argument', 'evidence'],
}
const clusterText = c => `Cluster ${c.id} [${c.severity}] ${c.file}:${c.line}\nClaim: ${c.claim}\nReviewer evidence:\n` +
  c.members.map(m => `- (${m.soul}) ${m.scenario} | ${m.evidence}`).join('\n')

const fights = await pipeline(
  disputed,
  c => agent(
    `ATTACK. Try to refute this code-review finding by reading the actual code. ${where}\n${project}\n\n${clusterText(c)}\n\n` +
    `Look for: the scenario is unreachable, already handled elsewhere (grep the repo), contradicted by a test, or not worth the change. ` +
    `holds=true means you could NOT refute it. Quote code as evidence.`,
    { label: `attack:${c.id}`, phase: 'Fight', schema: FIGHT, model: 'sonnet' }
  ),
  (attack, c) => attack && agent(
    `REBUTTAL. A reviewer raised a finding and an attacker tried to refute it. Answer the attack using the actual code. ${where}\n\n${clusterText(c)}\n\n` +
    `Attack (holds=${attack.holds}): ${attack.argument}\nAttack evidence: ${attack.evidence}\n\n` +
    `holds=true means the finding still stands after the attack. Concede honestly if the attack is right. Quote code.`,
    { label: `rebut:${c.id}`, phase: 'Fight', schema: FIGHT, model: 'sonnet' }
  ).then(rebuttal => ({ attack, rebuttal }))
)
const fightById = {}
disputed.forEach((c, i) => {
  const f = fights[i]
  fightById[c.id] = f && f.rebuttal ? { attack: f.attack, rebuttal: f.rebuttal, unresolved: false } : { attack: f && f.attack, rebuttal: null, unresolved: true }
})
const tally = { disputed: disputed.length, skipped: skipped.length, unresolved: Object.values(fightById).filter(f => f.unresolved).length }

// ---------- Judge ----------
phase('Judge')
const forJudge = clusters.map(c => ({
  id: c.id, severity: c.severity, file: c.file, line: c.line, claim: c.claim, raisedBy: c.raisedBy,
  evidence: c.members.map(m => ({ soul: m.soul, scenario: m.scenario, evidence: m.evidence, fix: m.fix })),
  fight: fightById[c.id] || (skipped.includes(c.id) ? 'skipped (over dispute limit)' : 'undisputed (raised by every present soul)'),
}))
const judged = await agent(
  `You are the judge of a PR council. Read your soul file ${A.soulsDir}/judge.md and the calibration set ${A.calibrationPath}, and follow them. ` +
  `You may read ${A.contextDir}/context.md for project rules. Do NOT read the diff or the code.\n\n` +
  `Souls present: ${soulsPresent} of 3. Soul verdicts: ${JSON.stringify(present.map(r => ({ soul: r.soul, verdict: r.verdict, findings: r.findings.length })))}\n` +
  `Fight tally: ${JSON.stringify(tally)}\n\nClusters:\n${JSON.stringify(forJudge, null, 1)}\n\n` +
  `Rule on every cluster (keep/drop + reason). For kept ones write the item comment. Then give the overall verdict and a one-line summary.`,
  {
    label: 'judge', phase: 'Judge', model: 'opus',
    schema: {
      type: 'object',
      properties: {
        verdict: { type: 'string', enum: ['approve', 'comment', 'request_changes'] },
        summary: { type: 'string' },
        rulings: { type: 'array', items: { type: 'object', properties: { clusterId: { type: 'string' }, ruling: { type: 'string', enum: ['keep', 'drop'] }, reason: { type: 'string' } }, required: ['clusterId', 'ruling', 'reason'] } },
        items: {
          type: 'array',
          items: {
            type: 'object',
            properties: {
              clusterId: { type: 'string' }, file: { type: 'string' }, line: { type: 'integer' },
              severity: { type: 'string', enum: ['blocker', 'major', 'minor', 'nit'] }, body: { type: 'string' },
            },
            required: ['clusterId', 'file', 'line', 'severity', 'body'],
          },
        },
      },
      required: ['verdict', 'summary', 'rulings', 'items'],
    },
  }
)
if (!judged) {
  return { error: 'judge returned nothing', soulsPresent, clusters: forJudge, tally, final: null }
}

// ---------- Verify ----------
phase('Verify')
const VERIFY = {
  type: 'object',
  properties: {
    confirmed: { type: 'boolean' },
    reason: { type: 'string' },
    file: { type: 'string' }, line: { type: 'integer', description: 'corrected line in the new file if the given one is off' },
  },
  required: ['confirmed', 'reason'],
}
const verified = await pipeline(judged.items, it => agent(
  `VERIFY one review comment before it is shown to the author. ${where}\n\n` +
  `Comment on ${it.file}:${it.line} [${it.severity}]:\n"${it.body}"\n\n` +
  `Supporting evidence from the council:\n${JSON.stringify((clusters.find(c => c.id === it.clusterId) || { members: [] }).members.map(m => m.evidence))}\n\n` +
  `Read the code yourself. confirmed=true only if you can prove the comment is correct from the code as it stands at this head ` +
  `(grep the whole repo before accepting "missing"/"not handled"; check that a claimed throw or failure path is actually reachable). ` +
  `If correct but the line is off, give the corrected file/line. If you cannot prove it, confirmed=false with the reason.`,
  { label: `verify:${it.clusterId}`, phase: 'Verify', schema: VERIFY, model: 'opus' }
))

const items = [], dropped = []
judged.items.forEach((it, i) => {
  const v = verified[i]
  if (!v) dropped.push({ ...it, reason: 'verifier returned nothing' })
  else if (!v.confirmed) dropped.push({ ...it, reason: v.reason })
  else items.push({ ...it, file: v.file || it.file, line: v.line || it.line })
})
log(`${items.length} items confirmed, ${dropped.length} dropped by the verifier`)

// ---------- Final verdict ----------
let verdict = judged.verdict
const worst = items.reduce((w, it) => Math.min(w, SEV[it.severity]), 9)
if (!items.length) verdict = judged.verdict === 'approve' && soulsPresent === 3 ? 'approve' : null
else if (worst > 0 && verdict === 'request_changes') verdict = 'comment'
else if (verdict === 'request_changes' && items.filter(it => it.severity === 'blocker').every(it => (fightById[it.clusterId] || {}).unresolved)) verdict = 'comment'
if (verdict === 'approve' && (soulsPresent < 3 || worst <= 2)) verdict = 'comment'

const label = { approve: 'Approve', comment: 'Comment', request_changes: 'Request changes' }
const head = verdict ? `${label[verdict]}${soulsPresent < 3 ? ` (${soulsPresent} of 3 souls)` : ''}: ${judged.summary}` : `Nothing survived verification${soulsPresent < 3 ? ` (${soulsPresent} of 3 souls)` : ''}.`
const githubText = [head, '', ...items.sort((a, b) => SEV[a.severity] - SEV[b.severity]).map(it => `- \`${it.file}:${it.line}\` ${it.body}`)].join('\n').trim()

return {
  error: null,
  soulVerdicts: present.map(r => ({ soul: r.soul, verdict: r.verdict, findings: r.findings.length })),
  clusters: forJudge.map(c => ({ ...c, ruling: (judged.rulings.find(r => r.clusterId === c.id) || {}) })),
  tally,
  final: { pr: A.prNumber || null, headSha: A.headSha || null, verdict, soulsPresent, githubText, items, dropped, skipped },
}