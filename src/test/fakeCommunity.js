import { USER, bodyOf, fail, mockServer, ok, reply } from './helpers.jsx'

export const TECH = 'הנדסה ותחזוקת מטוסים'
export const HQ = 'מטה והנהלה'
export const CREW = 'צוות אוויר (טייסים ודיילים)'

const person = (id, fullName, department, name) => ({ id, fullName, department, email: `${name}@airflow.co.il` })
export const OMER = person(2, 'עומר כהן', TECH, 'omer')
export const YAEL = person(3, 'יעל ישראלי', HQ, 'yael')
export const NOA = person(4, 'נועה לוי', CREW, 'noa')
export const YOAV = person(5, 'יואב מזרחי', TECH, 'yoav1')
export const OTHER_YOAV = person(6, 'יואב מזרחי', TECH, 'yoav2')
export const TAL = person(7, 'Tal Green', null, 'tal')
const PEOPLE = [OMER, YAEL, NOA, YOAV, OTHER_YOAV, TAL]
const ME = { id: USER.id, fullName: USER.fullName, department: USER.department, email: USER.email }

/**
 * A fake server with delegations, seen by USER. `delegates` maps the id of each member to the id of the
 * chosen one, and a test may change it, as other members do. `overrides` replaces routes.
 */
export function serveCommunity(delegates = {}, overrides = {}) {
  const find = (id) => [ME, ...PEOPLE].find((member) => member.id === id)
  const chainOf = (id) => (delegates[id] ? [find(delegates[id]), ...chainOf(delegates[id])] : [])
  const directOf = (id) => PEOPLE.filter((member) => delegates[member.id] === id)
  const countBehind = (id) => directOf(id).reduce((sum, member) => sum + 1 + countBehind(member.id), 0)
  const now = () => new Date().toISOString()

  /** The answer of /delegations/me, and also the data of a live event. */
  const getState = () => ({
    delegate: find(delegates[ME.id]) ?? null,
    outgoingChain: chainOf(ME.id),
    incoming: {
      directCount: directOf(ME.id).length,
      totalDelegatedCount: countBehind(ME.id),
      effectiveVotingPower: countBehind(ME.id) + 1,
      directDelegators: directOf(ME.id).map((member) => ({ ...member, transitiveBehindCount: countBehind(member.id) })),
    },
    serverTime: now(),
  })

  function choose(id) {
    if (!find(id)) return fail(404, 17)
    const path = [find(id), ...chainOf(id)]
    const meIndex = path.findIndex((member) => member.id === ME.id)
    if (meIndex >= 0) {
      const cyclePath = [ME, ...path.slice(0, meIndex + 1)].map(({ id: userId, fullName, department }) => ({ id: userId, fullName, department }))
      return reply(409, { success: false, errorCode: 16, message: 'server text', cyclePath })
    }
    delegates[ME.id] = id
    return ok(getState())
  }

  const server = mockServer({
    '/auth/me': () => ok({ user: USER }),
    '/delegations/me': (options) => {
      if (options.method === 'PUT') return choose(bodyOf([null, options]).delegateId)
      if (options.method === 'DELETE') delete delegates[ME.id]
      return ok(getState())
    },
    '/delegations/candidates': () => ok({
      candidates: PEOPLE.map((member) => ({
        ...member, isCurrentDelegate: delegates[ME.id] === member.id, wouldCreateCycle: chainOf(member.id).some(({ id }) => id === ME.id),
      })),
      departments: [CREW, TECH, HQ],
      serverTime: now(),
    }),
    ...overrides,
  })
  return { server, delegates, getState }
}
