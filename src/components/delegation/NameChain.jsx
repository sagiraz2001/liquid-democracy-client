import { Fragment } from 'react'

/** Names in the order a vote passes between them: from right to left, like the text around them. */
export default function NameChain({ names }) {
  return names.map((name, index) => (
    // The same name can appear twice: a cycle ends where it began.
    <Fragment key={index}>
      {index > 0 && ' ← '}
      <bdi className="font-semibold">{name}</bdi>
    </Fragment>
  ))
}
