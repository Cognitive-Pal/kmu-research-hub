# Calibrating the meaning layer

The duplication check's meaning layer turns the cosine similarity between two bge-m3 embeddings into a score from 0 to 100:

```
meaning = round(clamp((cos - meaningFloor) / (meaningCeil - meaningFloor), 0, 1) * 100)
```

`meaningFloor` and `meaningCeil` start at 0.55 and 0.92. Before the pilot, calibrate them against real KMU titles so that the bands mean what they say: a reworded copy of a study lands in **Blocked**, a study on a similar topic lands in **Similar work exists**, and an unrelated study lands in **Looks original**.

## 1. Build the pairs

Sit down with Prof. Sajida and IPMR's thesis archive and write 50 pairs of titles, each with 3 to 6 keywords:

- 15 **same**: the same study, reworded (different word order, synonyms, a population or setting described differently).
- 15 **similar**: a similar topic, but a different study (another population, intervention, outcome or design).
- 20 **different**: unrelated studies, including some from the same department so the pairs are not too easy.

Save them as `docs/calibration/pairs.csv` with this header (see `pairs.example.csv`):

```
title_a,keywords_a,title_b,keywords_b,label
```

Separate keywords with `;`. Quote any title that contains a comma. `label` is `same`, `similar` or `different`. Do not commit `pairs.csv`: it holds real thesis titles.

## 2. Run the script

The script embeds both titles of every pair with Workers AI `@cf/baai/bge-m3` over Cloudflare's REST API, the same model the Worker uses. It needs an API token with the Workers AI Read permission.

```bash
CF_ACCOUNT_ID=... CF_AI_TOKEN=... bun scripts/calibrate-meaning.ts docs/calibration/pairs.csv
```

It searches every floor from 0.30 to 0.80 and every ceiling from floor + 0.05 to 0.99, in steps of 0.01, and keeps the pair of constants that puts the most pairs in their expected band (using the current `warnAt` and `blockAt` defaults). It prints:

- the best floor, ceiling and accuracy,
- a confusion table: for each label, how many pairs landed in each band,
- the rule change to make.

Read the confusion table, not just the accuracy. A **same** pair landing in **Looks original** is the costly mistake; if there are any, look at those pairs before applying the result.

## 3. Apply the result

Sign in as a KMU admin, open `/kmu/rules`, set **meaningFloor** and **meaningCeil** to the printed values, and save with the note the script prints:

> Calibrated on <date> with <n> pairs, accuracy <x>%

The change applies to new checks only; stored checks keep the rules version they ran under. Recalibrate if the embedding model changes.
