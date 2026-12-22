"use client";

import { useEffect, useState } from "react";

type WrappedSummary = {
  commits: number;
  pullRequestsMerged: number;
  reviewsCompleted: number;
  branchesCreated: number;
  repositoriesTouched: number;
  monthlyCommits: number[];
};

const stats = [
  { value: "1,248", label: "commits shipped", detail: "+18% vs. last year", tone: "violet" },
  { value: "86", label: "pull requests merged", detail: "across 7 repositories", tone: "orange" },
  { value: "142", label: "reviews completed", detail: "your feedback traveled", tone: "blue" },
  { value: "23", label: "branches created", detail: "18 made it to trunk", tone: "green" },
];

const activity = [
  { icon: "↗", title: "PR #9653 merged", subtitle: "Node.js runtime upgrade · k5Next.Ui", time: "Today, 07:58", color: "orange" },
  { icon: "✓", title: "Review approved", subtitle: "Modernize deployment pipeline · ADO.Infra", time: "Yesterday, 16:42", color: "green" },
  { icon: "⌁", title: "Branch created", subtitle: "features/lrzwbez/devops-wrapped · k5Next.Orchestrator", time: "Dec 20, 10:14", color: "violet" },
];

export default function Home() {
  const [year, setYear] = useState("2026");
  const [isPlaying, setIsPlaying] = useState(false);
  const [summary, setSummary] = useState<WrappedSummary | null>(null);

  useEffect(() => {
    fetch(`/api/wrapped?year=${year}`)
      .then((response) => response.ok ? response.json() : null)
      .then((data: WrappedSummary | null) => data?.monthlyCommits && setSummary(data))
      .catch(() => undefined);
  }, [year]);

  const data = summary ?? {
    commits: 1248,
    pullRequestsMerged: 86,
    reviewsCompleted: 142,
    branchesCreated: 23,
    repositoriesTouched: 7,
    monthlyCommits: [38, 51, 44, 72, 64, 81, 57, 91, 77, 68, 84, 102],
  };
  const maxCommits = Math.max(...data.monthlyCommits, 1);
  const displayStats = [
    { value: data.commits.toLocaleString(), label: "commits shipped", detail: "from Azure DevOps", tone: "violet" },
    { value: data.pullRequestsMerged.toLocaleString(), label: "pull requests merged", detail: `${data.repositoriesTouched} repositories touched`, tone: "orange" },
    { value: data.reviewsCompleted.toLocaleString(), label: "reviews completed", detail: "your feedback traveled", tone: "blue" },
    { value: data.branchesCreated.toLocaleString(), label: "branches created", detail: "local repository activity", tone: "green" },
  ];

  return (
    <main className="shell">
      <nav className="topbar">
        <div className="brand"><span className="brand-mark">⌁</span><span>devops<span className="brand-accent">wrapped</span></span></div>
        <div className="nav-actions">
          <label className="year-select">Year <select value={year} onChange={(event) => setYear(event.target.value)}><option>2026</option><option>2025</option></select></label>
          <button className="avatar" aria-label="Open profile">LW</button>
        </div>
      </nav>

      <section className="hero section-grid">
        <div className="hero-copy">
          <div className="eyebrow"><span className="pulse-dot" /> YOUR ENGINEERING YEAR · {year}</div>
          <h1>You shipped<br /><span>momentum.</span></h1>
          <p className="hero-intro">A year of thoughtful commits, brave refactors and the pull requests that moved k5Next forward.</p>
          <button className="primary-button" onClick={() => setIsPlaying(!isPlaying)}>{isPlaying ? "Pause story" : "Play your story"}<span>→</span></button>
          <div className="hero-meta"><span className="mini-avatar">LW</span><span>Wrapped for <strong>Lucas W.</strong></span><span className="meta-divider" /><span>k5Next.Code</span></div>
        </div>
        <div className="hero-art" aria-label="Abstract data visualization">
          <div className="orbit orbit-one" /><div className="orbit orbit-two" /><div className="orbit orbit-three" />
          <div className="hero-number">{data.commits.toLocaleString()}<span>commits</span></div>
          <span className="floating-label label-one">+18% <small>year over year</small></span>
          <span className="floating-label label-two">7 <small>repos touched</small></span>
          <span className="floating-label label-three">∞ <small>ideas shipped</small></span>
          <div className="spark spark-a" /><div className="spark spark-b" /><div className="spark spark-c" />
        </div>
      </section>

      <section className="stats-grid" aria-label="Year summary">
        {displayStats.map((stat) => <article className={`stat-card ${stat.tone}`} key={stat.label}><div className="stat-value">{stat.value}</div><div className="stat-label">{stat.label}</div><div className="stat-detail">{stat.detail}</div></article>)}
      </section>

      <section className="content-grid">
        <article className="panel chart-panel">
          <div className="panel-heading"><div><div className="kicker">THE RHYTHM</div><h2>Your year in motion</h2></div><span className="chart-total">{data.commits.toLocaleString()} <small>commits</small></span></div>
          <div className="bar-chart" aria-label="Monthly commits chart">{data.monthlyCommits.map((count, index) => <div className="bar-column" key={index}><span className="bar-value">{count}</span><div className="bar-track"><div className="bar" style={{ height: `${(count / maxCommits) * 100}%` }} /></div><span className="month">{["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"][index]}</span></div>)}</div>
          <div className="chart-footer"><span><i className="legend-dot" /> commits per month</span><span className="highlight-text">August was your power month <b>↗</b></span></div>
        </article>
        <article className="panel badge-panel"><div className="kicker">YOUR 2026 BADGE</div><div className="badge-icon">✦</div><h2>The Bridge Builder</h2><p>You left 142 thoughtful reviews and helped 31 teammates get their work over the line.</p><div className="badge-rule" /><div className="badge-foot"><span>UNLOCKED</span><span>01 / 04</span></div></article>
      </section>

      <section className="content-grid lower-grid">
        <article className="panel activity-panel"><div className="panel-heading"><div><div className="kicker">RECENT HIGHLIGHTS</div><h2>Small moments, big impact</h2></div><button className="text-button">View all ↗</button></div><div className="activity-list">{activity.map((item) => <div className="activity-row" key={item.title}><div className={`activity-icon ${item.color}`}>{item.icon}</div><div className="activity-copy"><strong>{item.title}</strong><span>{item.subtitle}</span></div><time>{item.time}</time></div>)}</div></article>
        <article className="panel quote-panel"><div className="quote-mark">“</div><blockquote>Good software is built by people who care about the details.</blockquote><div className="quote-footer"><span className="mini-avatar orange-avatar">DW</span><span>David Welz<br /><small>your most frequent collaborator</small></span></div></article>
      </section>

      <footer><span>DEVOPS WRAPPED · A YEAR IN ENGINEERING</span><span>Data refreshed Dec 22, 2026 <i className="pulse-dot" /></span></footer>
    </main>
  );
}
