import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  HiArrowLeft,
  HiOutlineBolt,
  HiOutlinePrinter,
  HiOutlineShare,
} from 'react-icons/hi2';
import { FiDroplet } from 'react-icons/fi';
import AppLayout from '../components/AppLayout';
import SkeletonScreen from '../components/SkeletonScreen';
import { electricityReadings, waterReadings } from '../data/dummyData';

const utilityCopy = {
  electricity: {
    title: 'Electricity',
    summary: 'Monthly energy overview',
    total: '428',
    unit: 'kWh',
    delta: '-12%',
    lastMonth: 'vs last month',
    range: 'Nov 2025 — Oct 2026',
    badge: '12 months',
    readings: electricityReadings,
    stat1: { label: 'Est. 2025', value: '$86.42', foot: 'On track' },
    stat2: { label: 'Daily avg', value: '14.3 kWh', foot: 'This month' },
    stat3: { label: 'Peak day', value: '48 kWh', foot: 'Oct 15' },
    message: 'Better than last month',
    detail: 'You saved $8 with less heat pump use. Evening cooling remains the largest load.',
    icon: HiOutlineBolt,
  },
  water: {
    title: 'Water',
    summary: 'Monthly consumption overview',
    total: '3,812',
    unit: 'L',
    delta: '-8%',
    lastMonth: 'vs last month',
    range: 'Nov 2025 — Oct 2026',
    badge: '12 months',
    readings: waterReadings,
    stat1: { label: 'Est. 2025', value: '$31.08', foot: 'On track' },
    stat2: { label: 'Day avg', value: '127 L', foot: 'This month' },
    stat3: { label: 'Peak day', value: '172 L', foot: 'Oct 15' },
    message: 'Better than last month',
    detail: 'Usage stayed under your household target on 24 days. Laundry efficiency improved most.',
    icon: FiDroplet,
  },
};

function UtilityPage({ kind = 'electricity' }) {
  const [loading, setLoading] = useState(true);
  const config = utilityCopy[kind];
  const Icon = config.icon;

  useEffect(() => {
    const timer = window.setTimeout(() => setLoading(false), 450);
    return () => window.clearTimeout(timer);
  }, [kind]);

  const header = (
    <div className="top-bar">
        <div className="header-nav">
          <Link to="/" className="back-link" aria-label="Back">
            <HiArrowLeft className="icon-base" />
          </Link>
          <div>
            <div className="section-title">{config.title}</div>
            <div className="section-subtitle">{config.summary}</div>
          </div>
        </div>
        <button className="icon-button" type="button" aria-label="Actions">
          <HiOutlineBolt className="icon-base" />
        </button>
    </div>
  );

  return (
    <AppLayout header={header} contentClassName="utility-screen">
      {loading ? <SkeletonScreen /> : <>
      <section className="utility-overview card-panel">
        <div className="utility-total-row">
          <div className="utility-icon"><Icon className="utility-icon-svg" /></div>
          <div className="utility-total-value">{config.total}<span>{config.unit}</span></div>
          <div className="utility-delta">{config.delta}</div>
        </div>
        <div className="utility-subline">{config.lastMonth}</div>
      </section>

      <section className="chart-card card-panel">
        <div className="chart-header">
          <span>Monthly usage</span>
          <span className="chip">{config.badge}</span>
        </div>

        <div className="chart-range">{config.range}</div>

        <div className="bar-chart" aria-label={`${config.title} usage chart`}>
          {config.readings.map((item) => (
            <div key={`${config.title}-${item.month}`} className="bar-wrap">
              <div className="bar" style={{ height: `${item.value}%` }} />
              <span>{item.month}</span>
            </div>
          ))}
        </div>

        <div className="chart-bottom">
          <span>Average · {config.total} {config.unit}</span>
          <span>Measured in kWh</span>
        </div>
      </section>

      <section className="mini-stats">
        {[config.stat1, config.stat2, config.stat3].map((stat) => (
          <div key={stat.label} className="detail-stat card-panel">
            <div className="detail-stat-top">
              <span>{stat.label}</span>
              <span>{stat.value}</span>
            </div>
            <small>{stat.foot}</small>
          </div>
        ))}
      </section>

      <section className="insight-box card-panel">
        <div className="insight-title">{config.message}</div>
        <div className="insight-copy">{config.detail}</div>
      </section>

      <div className="cta-row">
        <button className="secondary-button" type="button">
          <HiOutlineShare className="button-icon" /> Share
        </button>
        <button className="primary-button" type="button">
          <HiOutlinePrinter className="button-icon" /> Print
        </button>
      </div>

      </>}
    </AppLayout>
  );
}

export default UtilityPage;
