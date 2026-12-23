import { useState } from "react"
import { createFileRoute, notFound } from "@tanstack/react-router"
import {
  ActionBar,
  AppShell,
  AvatarStack,
  BottomNav,
  Button,
  Checkbox,
  ColumnMapper,
  DataTable,
  Dialog,
  EmptyState,
  FacetGroup,
  Field,
  JourneyTrack,
  KeywordInput,
  LayerScores,
  MatchItem,
  MetaList,
  MobileTopBar,
  Notice,
  Pagination,
  Panel,
  Person,
  PublicHeader,
  RequestCard,
  ResearchCard,
  ResearchId,
  SearchBar,
  Select,
  SimilarityBadge,
  SimilarityMeter,
  StatusBadge,
  Steps,
  Tabs,
  Team,
  TextArea,
  TextInput,
  Wordmark,
} from "@/components/rh"
import type { ReactNode } from "react"

/** Every design system component on one page, to compare with design/research-hub-ds/screens. Dev only. */
export const Route = createFileRoute("/dev/gallery")({
  beforeLoad: () => {
    if (!import.meta.env.DEV) throw notFound()
  },
  component: Gallery,
})

const here = { to: "/dev/gallery" } as const
const TITLE =
  "Effects of core stabilization exercise on chronic low back pain in nurses of Peshawar hospitals"

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section
      style={{
        display: "grid",
        gridTemplateColumns: "minmax(0, 1fr)",
        gap: 16,
      }}
    >
      <p className="rh-overline">{title}</p>
      {children}
    </section>
  )
}

const row = {
  display: "flex",
  gap: 12,
  flexWrap: "wrap",
  alignItems: "center",
} as const

function Gallery() {
  const [dialog, setDialog] = useState(false)
  const [theme, setTheme] = useState<"light" | "dark">("light")
  return (
    <main
      style={{
        display: "grid",
        gridTemplateColumns: "minmax(0, 1fr)",
        gap: 40,
        maxWidth: 880,
        margin: "0 auto",
        padding: "32px 16px 64px",
      }}
    >
      <div style={{ ...row, justifyContent: "space-between" }}>
        <h1 className="rh-page-title">Design system gallery</h1>
        <Button
          variant="quiet"
          size="sm"
          icon="eye"
          onClick={() => {
            const next = theme === "light" ? "dark" : "light"
            document.documentElement.dataset.theme = next
            setTheme(next)
          }}
        >
          {theme === "light" ? "Dark" : "Light"} theme
        </Button>
      </div>
      <Section title="Brand and buttons">
        <div style={row}>
          <Wordmark link={{ to: "/" }} />
          <Wordmark compact />
        </div>
        <div style={row}>
          <Button variant="primary" icon="check">
            Accept student
          </Button>
          <Button>Decline</Button>
          <Button variant="quiet" icon="bell" iconOnly>
            Notifications
          </Button>
          <Button variant="link" iconRight="arrow-right" link={here}>
            View similarity report
          </Button>
          <Button variant="danger">Remove</Button>
          <Button variant="primary" loading>
            Saving
          </Button>
          <Button size="sm">Small</Button>
          <Button size="lg" variant="primary">
            Large
          </Button>
        </div>
      </Section>

      <Section title="Forms">
        <Field
          label="Proposed title"
          htmlFor="t"
          count="17 words"
          hint="Name the intervention, the condition and the population."
        >
          <TextArea id="t" rows={2} defaultValue={TITLE} />
        </Field>
        <Field label="Keywords" htmlFor="k" count="4 of 6">
          <KeywordInput
            id="k"
            keywords={[
              "low back pain",
              "core stabilization",
              "nurses",
              "Peshawar",
            ]}
          />
        </Field>
        <Field
          label="Supervisor"
          htmlFor="s"
          hint="Dr. Farah Naz has 3 of 8 places left this session."
        >
          <Select
            id="s"
            defaultValue="Dr. Farah Naz"
            options={["Dr. Farah Naz", "Dr. Imran Ullah", "Dr. Saima Gul"]}
          />
        </Field>
        <Field
          label="Enrollment number"
          htmlFor="e"
          error="Use the number on your student card."
        >
          <TextInput id="e" mono invalid defaultValue="21-IPMR-01" />
        </Field>
        <Field label="Email" htmlFor="m" optional>
          <TextInput
            id="m"
            icon="mail"
            type="email"
            placeholder="you@example.com"
          />
        </Field>
        <Checkbox label="I confirm this is my own idea" defaultChecked />
        <SearchBar />
        <SearchBar size="md" placeholder="Search by student or title" />
      </Section>

      <Section title="Status and similarity">
        <div style={row}>
          {(
            [
              "draft",
              "awaiting",
              "accepted",
              "revision",
              "approved",
              "rejected",
              "declined",
              "completed",
              "pending",
              "verified",
            ] as const
          ).map((s) => (
            <StatusBadge key={s} status={s} />
          ))}
        </div>
        <div style={row}>
          <SimilarityBadge score={38} />
          <SimilarityBadge score={64} />
          <SimilarityBadge score={91} />
        </div>
        <SimilarityMeter score={64} />
        <SimilarityMeter score={91} compact />
        <SimilarityMeter score={22} plain />
        <LayerScores exact={false} wording={58} meaning={64} />
        <MatchItem
          title="Effect of core stability exercises on low back pain among staff nurses"
          id="IPMR-DPT-2023-018"
          year={2023}
          program="DPT"
          supervisor="Dr. Saima Gul"
          wording={58}
          meaning={64}
          link={here}
        />
      </Section>

      <Section title="Records">
        <div style={row}>
          <ResearchId value="IPMR-DPT-2026-045" copyable />
          <ResearchId value="IPMR-DPT-2026-045" plain />
        </div>
        <ResearchId value="IPMR-DPT-2026-045" size="lg" />
        <ResearchCard
          title={TITLE}
          student="Ayesha Khan"
          supervisor="Dr. Farah Naz"
          id="IPMR-DPT-2026-045"
          program="DPT"
          institute="IPMR"
          year={2026}
          abstract="This randomized controlled trial will compare core stabilization exercise with routine physiotherapy in female nurses."
          highlight="core"
          pdf
          link={here}
        />
        <FacetGroup
          title="Program"
          options={[
            { value: "DPT", label: "DPT", count: 812, checked: true },
            { value: "MSPT", label: "MS Physical Therapy", count: 214 },
            { value: "MSST", label: "MS Speech Therapy", count: 96 },
            { value: "BSN", label: "BS Nursing", count: 88 },
            { value: "MPH", label: "MPhil Public Health", count: 41 },
            { value: "PHD", label: "PhD Rehabilitation", count: 0 },
          ]}
        />
        <JourneyTrack
          steps={[
            { label: "Title checked", meta: "26 Nov 2026", state: "done" },
            {
              label: "Supervisor accepted",
              meta: "27 Nov 2026",
              state: "done",
            },
            {
              label: "Title approval",
              meta: "Waiting for Dr. Farah Naz",
              state: "current",
            },
            { label: "Thesis completed", state: "upcoming" },
          ]}
        />
        <Steps items={["Account", "Academic", "Done"]} current={1} />
      </Section>

      <Section title="People">
        <div style={row}>
          <Person name="Dr. Farah Naz" sub="Supervisor · IPMR" />
          <AvatarStack
            names={[
              "Ayesha Khan",
              "Usman Ali",
              "Maryam Bibi",
              "Sana Gul",
              "Bilal Hussain",
            ]}
          />
        </div>
        <Team
          removable
          members={[
            {
              name: "Ayesha Khan",
              sub: "21-IPMR-0147",
              role: "Lead",
              status: "joined",
              you: true,
              locked: true,
            },
            {
              name: "Usman Ali",
              sub: "21-IPMR-0212",
              role: "Student",
              status: "invited",
            },
            {
              name: "Maryam Bibi",
              sub: "21-IPMR-0031",
              role: "Student",
              status: "approval",
            },
          ]}
        />
        <RequestCard
          student="Ayesha Khan"
          program="DPT"
          semester={9}
          enrollment="21-IPMR-0147"
          when="2 days ago"
          score={64}
          title={TITLE}
          keywords={["low back pain", "nurses"]}
          reportLink={here}
        />
        <RequestCard
          team={["Ayesha Khan", "Usman Ali", "Maryam Bibi", "Sana Gul"]}
          student="Ayesha Khan"
          program="DPT"
          semester={9}
          enrollment="21-IPMR-0147"
          when="4 days ago"
          score={27}
          title="Effect of mirror therapy on hand function in children with hemiplegic cerebral palsy"
          selected
          actions={false}
        />
      </Section>

      <Section title="Feedback">
        <Notice tone="info" title="Checks use every thesis KMU has.">
          Titles are compared by exact words, wording and meaning.
        </Notice>
        <Notice tone="success" title="Title approved." />
        <Notice
          tone="review"
          title="Similar work exists"
          action={<Button size="sm">Read matches</Button>}
        >
          Make clear how your study is different.
        </Notice>
        <Notice tone="blocked" title="Blocked">
          You need your supervisor&apos;s permission to continue.
        </Notice>
        <EmptyState
          title="No requests yet"
          body="Students who pick you as supervisor show up here."
        />
      </Section>

      <Section title="Structure">
        <Tabs
          items={[
            { id: "w", label: "Waiting", count: 3 },
            { id: "a", label: "Accepted", count: 12 },
            { id: "d", label: "Declined" },
          ]}
        />
        <DataTable
          columns={[
            { key: "id", label: "Research ID" },
            { key: "title", label: "Title" },
            { key: "year", label: "Year", numeric: true },
          ]}
          rows={[
            {
              key: "1",
              id: <ResearchId value="IPMR-DPT-2026-045" plain />,
              title: TITLE,
              year: 2026,
            },
            {
              key: "2",
              id: <ResearchId value="IPMR-DPT-2023-018" plain />,
              title: "Effect of Kinesio taping on knee osteoarthritis",
              year: 2023,
            },
          ]}
        />
        <Panel
          title="Record"
          action={
            <Button size="sm" icon="edit">
              Edit
            </Button>
          }
        >
          <MetaList
            items={[
              { label: "Student", value: "Ayesha Khan" },
              { label: "Supervisor", value: "Dr. Farah Naz" },
              { label: "Program", value: "Doctor of Physical Therapy" },
            ]}
          />
        </Panel>
        <ColumnMapper
          fields={["Title", "Student name", "Supervisor", "Year"]}
          rows={[
            {
              column: "Thesis Title",
              sample: "Effect of mirror therapy…",
              target: "Title",
              state: "auto",
            },
            { column: "Guide", sample: "Dr. Saima Gul", state: "choose" },
            { column: "Remarks", sample: "Bound copy", state: "skip" },
          ]}
        />
        <Pagination
          summary="Showing 1 to 20 of 1,284"
          pages={[1, 2, 3, "…", 65]}
          current={1}
        />
        <div style={row}>
          <Button variant="primary" onClick={() => setDialog(true)}>
            Open dialog
          </Button>
        </div>
        <Dialog
          open={dialog}
          onOpenChange={setDialog}
          title="Decline this request?"
          actions={
            <>
              <Button onClick={() => setDialog(false)}>Cancel</Button>
              <Button variant="danger" onClick={() => setDialog(false)}>
                Decline
              </Button>
            </>
          }
        >
          The student will see your reason and can pick another supervisor.
        </Dialog>
      </Section>

      <Section title="Phone">
        <div style={{ maxWidth: 375, border: "1px solid var(--line)" }}>
          <MobileTopBar onBack={() => history.back()} title="Submit a title" />
          <MobileTopBar
            right={
              <Button variant="quiet" icon="bell" iconOnly>
                Notifications
              </Button>
            }
          />
          <BottomNav
            items={[
              { label: "Home", icon: "home", link: { to: "/" } },
              { label: "Gallery", icon: "layers", link: here },
            ]}
          />
        </div>
        <ActionBar>
          <Button>Save draft</Button>
          <Button variant="primary">Send to supervisor</Button>
        </ActionBar>
      </Section>

      <Section title="Desktop layouts (phones use MobileTopBar and BottomNav)">
        <div
          style={{
            overflowX: "auto",
            position: "relative",
            border: "1px solid var(--line)",
          }}
        >
          <PublicHeader
            home={{ to: "/" }}
            links={[{ label: "Library", link: here }]}
            actions={
              <>
                <Button variant="quiet">Register</Button>
                <Button variant="primary">Sign in</Button>
              </>
            }
          />
        </div>
        <div
          style={{
            height: 420,
            overflow: "auto",
            position: "relative",
            border: "1px solid var(--line)",
          }}
        >
          <AppShell
            nav={[
              {
                items: [
                  { label: "Gallery", icon: "layers", count: 40, link: here },
                ],
              },
              {
                label: "Elsewhere",
                items: [{ label: "Home", icon: "home", link: { to: "/" } }],
              },
            ]}
            user={{ name: "Ayesha Khan", role: "DPT · Semester 9" }}
            crumbs={["Dev", "Gallery"]}
            topRight={
              <Button variant="quiet" icon="bell" iconOnly>
                Notifications
              </Button>
            }
          >
            <EmptyState title="Page content goes here" />
          </AppShell>
        </div>
      </Section>
    </main>
  )
}
