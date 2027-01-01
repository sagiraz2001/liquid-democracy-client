// A fake server with the real rules of liquid democracy, for journeys of several members. Everything is worked
// out from three facts: who chose whom, who voted, and the time. The browser is logged in as `viewer`, and the
// other members act through `as(member)`, as if from their own browsers.
import { act } from '@testing-library/react'
import { FakeEventSource } from './fakeEventSource.js'
import { bodyOf, fail, listReply, makeProposal, mockServer, ok, reply } from './helpers.jsx'

const at = (time) => new Date(time).toISOString()

export function serveLiquid({ viewer, members, delegates = {}, proposals }) {
  const community = [...members]
  const votes = Object.fromEntries(proposals.map(({ id }) => [id, {}]))
  const frozen = {} // What was true when each proposal closed.
  const refusals = [] // The next answers that are not normal: [method, path, function].

  const statusOf = ({ opensAt, closesAt }) => (Date.now() < opensAt ? 'SCHEDULED' : Date.now() < closesAt ? 'OPEN' : 'CLOSED')
  const find = (id, people = community) => people.find((member) => member.id === id)

  /** Like the real server, it freezes before anything can change. */
  function freezeClosed() {
    for (const proposal of proposals) {
      if (statusOf(proposal) === 'CLOSED') {
        frozen[proposal.id] ??= { people: [...community], links: { ...delegates }, choices: { ...votes[proposal.id] } }
      }
    }
  }
  const factsOf = ({ id }) => frozen[id] ?? { people: community, links: delegates, choices: votes[id] }

  const chainFrom = (id, links) => (links[id] ? [links[id], ...chainFrom(links[id], links)] : [])
  const deciderOf = (id, { links, choices }) => [id, ...chainFrom(id, links)].find((member) => choices[member])

  function tallyOf(proposal) {
    const facts = factsOf(proposal)
    const count = (choice, isDirect) => facts.people.filter(({ id }) => {
      const decider = deciderOf(id, facts)
      return facts.choices[decider] === choice && (!isDirect || decider === id)
    }).length
    const [forTotal, againstTotal] = [count('FOR'), count('AGAINST')]
    return {
      forDirect: count('FOR', true), forTotal, againstDirect: count('AGAINST', true), againstTotal,
      notCounted: facts.people.length - forTotal - againstTotal, eligibleVoters: facts.people.length,
      isFinal: statusOf(proposal) === 'CLOSED',
    }
  }

  function voteOf(userId, proposal) {
    const { people, links, choices } = factsOf(proposal)
    const nothing = { status: 'NOT_COUNTED', choice: null, wasEligible: true, overrodeDelegation: false, notCountedReason: null, stoppedByOverride: false }
    if (!find(userId, people)) return { ...nothing, wasEligible: false, notCountedReason: 'REGISTERED_AFTER_CLOSE', path: [] }
    const step = (id, role, choice = null) => ({ userId: id, fullName: find(id).fullName, department: find(id).department, role, choice })
    const chain = chainFrom(userId, links)
    const mine = choices[userId] ?? null
    const steps = (ids, role) => ids.map((id) => step(id, role))
    const me = step(userId, 'YOU', mine)
    if (mine) return { ...nothing, status: 'VOTED_DIRECT', choice: mine, overrodeDelegation: chain.length > 0, path: [me, ...steps(chain, 'BYPASSED')] }
    const index = chain.findIndex((id) => choices[id])
    if (index < 0) return { ...nothing, notCountedReason: chain.length ? 'CHAIN_NOT_VOTED' : 'NO_DELEGATE', path: [me, ...steps(chain, 'NOT_VOTED')] }
    const choice = choices[chain[index]]
    const skipped = chain.slice(index + 1, index + 2)
    return {
      ...nothing, status: 'VOTED_DELEGATED', choice, stoppedByOverride: skipped.length > 0,
      path: [me, ...steps(chain.slice(0, index), 'FORWARDED'), step(chain[index], 'DECIDED', choice), ...steps(skipped, 'BYPASSED')],
    }
  }

  const resultFor = (userId, proposal) => ({
    proposalId: proposal.id, status: statusOf(proposal), tally: tallyOf(proposal), myVote: voteOf(userId, proposal), serverTime: at(Date.now()),
  })
  const proposalFor = (userId, { opensAt, closesAt, ...proposal }) => makeProposal({
    ...proposal, opensAt: at(opensAt), closesAt: at(closesAt), ...resultFor(userId, { ...proposal, opensAt, closesAt }),
  })

  const directOf = (id) => community.filter((member) => delegates[member.id] === id)
  const countBehind = (id) => directOf(id).reduce((sum, member) => sum + 1 + countBehind(member.id), 0)
  const delegationsOf = (userId) => ({
    delegate: find(delegates[userId]) ?? null,
    outgoingChain: chainFrom(userId, delegates).map((id) => find(id)),
    incoming: {
      directCount: directOf(userId).length, totalDelegatedCount: countBehind(userId), effectiveVotingPower: countBehind(userId) + 1,
      directDelegators: directOf(userId).map((member) => ({ ...member, transitiveBehindCount: countBehind(member.id) })),
    },
    serverTime: at(Date.now()),
  })

  function sendCurrent(source) {
    const proposal = proposals.find(({ id }) => source.url.endsWith(`/proposals/${id}/stream`))
    source.send(proposal ? resultFor(viewer.id, proposal) : delegationsOf(viewer.id))
  }
  /** Every open page of the viewer receives its event. Called by itself after each change. */
  const push = () => FakeEventSource.active.filter(({ readyState }) => readyState === FakeEventSource.OPEN).forEach(sendCurrent)
  // Like the real server, a new connection first receives the current state.
  FakeEventSource.onCreate = (source) => queueMicrotask(() => {
    if (source.readyState === FakeEventSource.CLOSED) return // The page was left at once.
    source.connect()
    sendCurrent(source)
  })

  function requestVote(userId, proposal, choice) {
    freezeClosed()
    const status = statusOf(proposal)
    if (status !== 'OPEN') return fail(409, status === 'CLOSED' ? 12 : 11)
    if (choice) votes[proposal.id][userId] = choice
    else delete votes[proposal.id][userId]
    queueMicrotask(push)
    return ok(resultFor(userId, proposal))
  }

  function requestDelegate(userId, delegateId) {
    freezeClosed()
    if (delegateId) {
      const chain = [delegateId, ...chainFrom(delegateId, delegates)]
      if (chain.includes(userId)) {
        const path = [userId, ...chain.slice(0, chain.indexOf(userId) + 1)]
        return reply(409, { success: false, errorCode: 16, message: 'server text', cyclePath: path.map((id) => find(id)) })
      }
      delegates[userId] = delegateId
    } else {
      delete delegates[userId]
    }
    queueMicrotask(push)
    return ok(delegationsOf(userId))
  }

  const routes = {
    '/auth/me': () => ok({ user: viewer }),
    '/proposals': (options, url) => listReply(proposals.map((proposal) => proposalFor(viewer.id, proposal)), url),
    '/delegations/me': (options) => {
      if (options.method === 'GET') return ok(delegationsOf(viewer.id))
      return requestDelegate(viewer.id, options.method === 'PUT' ? bodyOf([null, options]).delegateId : null)
    },
    '/delegations/candidates': () => ok({
      candidates: community.filter(({ id }) => id !== viewer.id).map((member) => ({
        ...member, isCurrentDelegate: delegates[viewer.id] === member.id, wouldCreateCycle: chainFrom(member.id, delegates).includes(viewer.id),
      })),
      departments: [...new Set(community.map(({ department }) => department))],
      serverTime: at(Date.now()),
    }),
  }
  for (const proposal of proposals) {
    routes[`/proposals/${proposal.id}`] = () => ok({ proposal: proposalFor(viewer.id, proposal), serverTime: at(Date.now()) })
    routes[`/proposals/${proposal.id}/vote`] = (options) => requestVote(viewer.id, proposal, options.method === 'PUT' ? bodyOf([null, options]).choice : null)
  }
  const server = mockServer(Object.fromEntries(Object.entries(routes).map(([path, answer]) => [path, (options, url) => {
    freezeClosed()
    const index = refusals.findIndex(([method, refusedPath]) => method === options.method && refusedPath === path)
    return index < 0 ? answer(options, url) : refusals.splice(index, 1)[0][2](() => answer(options, url))
  }])))

  return {
    server,
    // `async` matters: after a plain function, act is already off while `await` still waits for it, and an
    // animation that ends in that moment makes React report an error.
    push: () => act(async () => push()),
    /** Acts as another member, from another browser. */
    as: ({ id }) => {
      const run = async (answer) => {
        let body
        await act(async () => { body = await answer.json() })
        return body
      }
      return {
        vote: (proposalId, choice) => run(requestVote(id, proposals.find((proposal) => proposal.id === proposalId), choice)),
        cancelVote: (proposalId) => run(requestVote(id, proposals.find((proposal) => proposal.id === proposalId), null)),
        choose: (delegate) => run(requestDelegate(id, delegate.id)),
        cancelDelegate: () => run(requestDelegate(id, null)),
      }
    },
    register: (member) => {
      freezeClosed()
      community.push(member)
    },
    /** The next request like this gets `answer(normalAnswer)` instead. */
    once: (method, path, answer) => refusals.push([method, path, answer]),
    /** Changing requests only: what the viewer really sent. */
    sent: () => server.mock.calls.filter(([, { method }]) => method !== 'GET').map(([url, { method }]) => `${method} ${new URL(url).pathname}`),
  }
}
