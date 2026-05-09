// ============================================================
// FILE: frontend/app/page.js
// Tech Stack: Next.js 14 App Router
// PURPOSE: Root page — redirect to dashboard.
//          In production, this could be a marketing landing page.
// ============================================================

import { redirect } from 'next/navigation';

export default function HomePage() {
  // Redirect to the dashboard
  redirect('/dashboard');
}
