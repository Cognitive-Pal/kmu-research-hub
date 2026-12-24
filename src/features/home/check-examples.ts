/**
 * Made-up titles for the homepage's duplication check demo. They show the three bands;
 * the real check runs only for a signed-in student, on their own title.
 */
export type CheckExample = {
  label: string
  title: string
  score: number
  layers: { exact: string; wording: string; meaning: string }
  matches: Array<{ title: string; meta: string; score: number }>
}

export const CHECK_EXAMPLES: Array<CheckExample> = [
  {
    label: "An original idea",
    title:
      "Effect of dry needling on upper trapezius trigger points in heavy smartphone users",
    score: 23,
    layers: { exact: "No match", wording: "17%", meaning: "23%" },
    matches: [
      {
        title: "Prevalence of text neck among university students in Peshawar",
        meta: "2025 · DPT · IPMR",
        score: 23,
      },
      {
        title:
          "Ischemic compression versus stretching for upper trapezius trigger points",
        meta: "2019 · DPT · IPMR",
        score: 19,
      },
    ],
  },
  {
    label: "Close to past work",
    title:
      "Core stability exercises for chronic low back pain in female nurses of Peshawar",
    score: 64,
    layers: { exact: "No match", wording: "64%", meaning: "58%" },
    matches: [
      {
        title:
          "Effect of core stability exercises on chronic non-specific low back pain among nurses",
        meta: "2021 · DPT · IPMR",
        score: 64,
      },
      {
        title:
          "Comparison of McKenzie and core stability exercises in chronic low back pain",
        meta: "2023 · MS Physical Therapy · IPMR",
        score: 52,
      },
    ],
  },
  {
    label: "Already studied",
    title:
      "Reliability of the Urdu version of the Oswestry Disability Index in chronic low back pain",
    score: 91,
    layers: { exact: "No match", wording: "91%", meaning: "89%" },
    matches: [
      {
        title:
          "Reliability of the Urdu version of the Oswestry Disability Index in patients with chronic low back pain",
        meta: "2020 · DPT · IPMR",
        score: 91,
      },
      {
        title:
          "Prevalence of low back pain among nurses working in tertiary care hospitals of Peshawar",
        meta: "2019 · DPT · IPMR",
        score: 41,
      },
    ],
  },
]

export function checkExample(i: number): CheckExample {
  const example = CHECK_EXAMPLES[i]
  if (!example) throw new Error(`No check example ${i}`)
  return example
}
