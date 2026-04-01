import Link from 'next/link';

export default function LandingPage() {
  const features = [
    {
      icon: (
        <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
        </svg>
      ),
      title: 'Document Intelligence',
      description: 'Upload PDFs and DOCX files for instant AI analysis. Get risk scores, extract key terms, identify parties, and ask questions about any document.',
    },
    {
      icon: (
        <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
        </svg>
      ),
      title: 'Legal Research',
      description: 'Ask jurisdiction-specific legal questions and receive comprehensive answers with case citations, statutory references, and argument analysis.',
    },
    {
      icon: (
        <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5m-1.414-9.414a2 2 0 112.828 2.828L11.828 15H9v-2.828l8.586-8.586z" />
        </svg>
      ),
      title: 'Draft Generation',
      description: 'Generate professional contracts, briefs, memos, NDAs, and demand letters in your firm\'s voice. Customized to your jurisdiction and practice area.',
    },
    {
      icon: (
        <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z" />
        </svg>
      ),
      title: 'Matter & Deadline Management',
      description: 'Track all your matters with cascade deadline intelligence. Automated alerts ensure nothing slips through the cracks on complex, multi-step matters.',
    },
    {
      icon: (
        <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8c-1.657 0-3 .895-3 2s1.343 2 3 2 3 .895 3 2-1.343 2-3 2m0-8c1.11 0 2.08.402 2.599 1M12 8V7m0 1v8m0 0v1m0-1c-1.11 0-2.08-.402-2.599-1M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
        </svg>
      ),
      title: 'Billing & Time Capture',
      description: 'Log time with AI-generated billing narratives. Track write-off risk, identify vague entries, and generate professional invoices automatically.',
    },
  ];

  const stats = [
    { value: '85%', label: 'Reduction in document review time' },
    { value: '3x', label: 'Faster legal research' },
    { value: '92%', label: 'Billing accuracy improvement' },
    { value: '40%', label: 'Increase in billable hours captured' },
  ];

  return (
    <div className="min-h-screen bg-white">
      {/* Navigation */}
      <nav className="fixed top-0 inset-x-0 z-50 bg-white/90 backdrop-blur border-b border-gray-100">
        <div className="max-w-7xl mx-auto px-6 py-4 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <div className="w-8 h-8 bg-navy-800 rounded-lg flex items-center justify-center">
              <svg className="w-5 h-5 text-gold-500" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 6l3 1m0 0l-3 9a5.002 5.002 0 006.001 0M6 7l3 9M6 7l6-2m6 2l3-1m-3 1l-3 9a5.002 5.002 0 006.001 0M18 7l3 9m-3-9l-6-2m0-2v2m0 16V5m0 16H9m3 0h3" />
              </svg>
            </div>
            <span className="text-xl font-bold text-navy-800">LexAI</span>
          </div>
          <div className="hidden md:flex items-center gap-8">
            <a href="#features" className="text-sm font-medium text-gray-600 hover:text-navy-800 transition-colors">Features</a>
            <a href="#stats" className="text-sm font-medium text-gray-600 hover:text-navy-800 transition-colors">Results</a>
          </div>
          <div className="flex items-center gap-3">
            <Link
              href="/login"
              className="text-sm font-medium text-gray-700 hover:text-navy-800 transition-colors px-4 py-2"
            >
              Sign In
            </Link>
            <Link
              href="/register"
              className="text-sm font-semibold bg-navy-800 text-white px-5 py-2 rounded-lg hover:bg-navy-700 transition-colors"
            >
              Get Started
            </Link>
          </div>
        </div>
      </nav>

      {/* Hero Section */}
      <section className="pt-32 pb-20 px-6">
        <div className="max-w-7xl mx-auto">
          <div className="text-center max-w-4xl mx-auto">
            <div className="inline-flex items-center gap-2 bg-gold-50 text-gold-700 px-4 py-2 rounded-full text-sm font-medium mb-8 border border-gold-200">
              <span className="w-2 h-2 bg-gold-500 rounded-full animate-pulse"></span>
              Powered by Claude AI
            </div>
            <h1 className="text-5xl md:text-6xl lg:text-7xl font-bold text-navy-800 leading-tight mb-6">
              AI-Powered Legal
              <br />
              <span className="gradient-text">Practice Management</span>
            </h1>
            <p className="text-xl text-gray-600 max-w-2xl mx-auto mb-10 leading-relaxed">
              LexAI transforms how law firms work. Analyze documents, research case law, draft agreements,
              and manage matters — all with the power of advanced AI.
            </p>
            <div className="flex flex-col sm:flex-row gap-4 justify-center">
              <Link
                href="/register"
                className="inline-flex items-center justify-center gap-2 bg-navy-800 text-white px-8 py-4 rounded-xl text-base font-semibold hover:bg-navy-700 transition-all shadow-lg hover:shadow-xl"
              >
                Start Free Trial
                <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 7l5 5m0 0l-5 5m5-5H6" />
                </svg>
              </Link>
              <Link
                href="/login"
                className="inline-flex items-center justify-center gap-2 bg-white text-navy-800 px-8 py-4 rounded-xl text-base font-semibold border-2 border-navy-200 hover:border-navy-400 transition-all"
              >
                Demo Login
                <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" />
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M2.458 12C3.732 7.943 7.523 5 12 5c4.478 0 8.268 2.943 9.542 7-1.274 4.057-5.064 7-9.542 7-4.477 0-8.268-2.943-9.542-7z" />
                </svg>
              </Link>
            </div>
            <p className="mt-4 text-sm text-gray-500">Demo: demo@lexai.com / demo1234</p>
          </div>

          {/* Hero Image / Dashboard Preview */}
          <div className="mt-20 relative">
            <div className="bg-gradient-to-br from-navy-800 to-navy-900 rounded-2xl p-6 shadow-2xl">
              <div className="bg-navy-700 rounded-xl p-4 mb-4 flex items-center gap-3">
                <div className="w-3 h-3 bg-red-400 rounded-full"></div>
                <div className="w-3 h-3 bg-yellow-400 rounded-full"></div>
                <div className="w-3 h-3 bg-green-400 rounded-full"></div>
                <div className="flex-1 bg-navy-600 rounded-md h-6 mx-4"></div>
              </div>
              <div className="grid grid-cols-4 gap-4 mb-4">
                {[
                  { label: 'Active Matters', value: '12', color: 'text-blue-300' },
                  { label: 'Pending Deadlines', value: '5', color: 'text-amber-300' },
                  { label: 'Hours This Month', value: '142', color: 'text-green-300' },
                  { label: 'Docs Processed', value: '47', color: 'text-purple-300' },
                ].map((stat) => (
                  <div key={stat.label} className="bg-navy-700/50 rounded-xl p-4">
                    <div className={`text-2xl font-bold ${stat.color}`}>{stat.value}</div>
                    <div className="text-xs text-navy-300 mt-1">{stat.label}</div>
                  </div>
                ))}
              </div>
              <div className="grid grid-cols-3 gap-4">
                <div className="col-span-2 bg-navy-700/50 rounded-xl p-4">
                  <div className="text-xs text-navy-300 mb-3 font-medium">UPCOMING DEADLINES</div>
                  {['File Answer to Complaint — 3 days', 'Due Diligence Review — 7 days', 'Review Employment Agreements — 5 days'].map((item) => (
                    <div key={item} className="flex items-center gap-2 mb-2">
                      <div className="w-2 h-2 bg-gold-500 rounded-full"></div>
                      <span className="text-xs text-navy-200">{item}</span>
                    </div>
                  ))}
                </div>
                <div className="bg-navy-700/50 rounded-xl p-4">
                  <div className="text-xs text-navy-300 mb-3 font-medium">AI ANALYSIS</div>
                  <div className="text-xs text-green-300 mb-1">✓ Low Risk (28/100)</div>
                  <div className="text-xs text-amber-300 mb-1">⚠ Moderate (45/100)</div>
                  <div className="text-xs text-red-300">⚡ High Risk (72/100)</div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Stats Section */}
      <section id="stats" className="py-16 bg-navy-800">
        <div className="max-w-7xl mx-auto px-6">
          <div className="grid grid-cols-2 md:grid-cols-4 gap-8">
            {stats.map((stat) => (
              <div key={stat.label} className="text-center">
                <div className="text-4xl font-bold text-gold-400 mb-2">{stat.value}</div>
                <div className="text-sm text-navy-200">{stat.label}</div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Features Section */}
      <section id="features" className="py-24 px-6 bg-legal-bg">
        <div className="max-w-7xl mx-auto">
          <div className="text-center mb-16">
            <h2 className="text-4xl font-bold text-navy-800 mb-4">Everything Your Firm Needs</h2>
            <p className="text-lg text-gray-600 max-w-2xl mx-auto">
              Five integrated AI modules that work together to transform your legal practice.
            </p>
          </div>
          <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-6">
            {features.map((feature, index) => (
              <div
                key={feature.title}
                className={`bg-white rounded-2xl p-8 shadow-card hover:shadow-card-hover transition-all card-hover ${
                  index === 4 ? 'md:col-span-2 lg:col-span-1' : ''
                }`}
              >
                <div className="w-12 h-12 bg-navy-50 text-navy-800 rounded-xl flex items-center justify-center mb-5">
                  {feature.icon}
                </div>
                <h3 className="text-lg font-semibold text-navy-800 mb-3">{feature.title}</h3>
                <p className="text-gray-600 text-sm leading-relaxed">{feature.description}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* CTA Section */}
      <section className="py-24 px-6 bg-navy-800">
        <div className="max-w-4xl mx-auto text-center">
          <h2 className="text-4xl font-bold text-white mb-4">
            Ready to Transform Your Practice?
          </h2>
          <p className="text-lg text-navy-200 mb-10 max-w-2xl mx-auto">
            Join forward-thinking law firms using LexAI to work smarter, reduce risk, and serve clients better.
          </p>
          <Link
            href="/register"
            className="inline-flex items-center gap-2 bg-gold-600 text-white px-10 py-4 rounded-xl text-lg font-semibold hover:bg-gold-500 transition-all shadow-lg"
          >
            Get Started Today
            <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 7l5 5m0 0l-5 5m5-5H6" />
            </svg>
          </Link>
          <p className="mt-4 text-navy-300 text-sm">No credit card required. Free 14-day trial.</p>
        </div>
      </section>

      {/* Footer */}
      <footer className="bg-navy-900 py-8 px-6">
        <div className="max-w-7xl mx-auto flex flex-col md:flex-row items-center justify-between gap-4">
          <div className="flex items-center gap-2">
            <div className="w-7 h-7 bg-navy-700 rounded-lg flex items-center justify-center">
              <svg className="w-4 h-4 text-gold-500" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 6l3 1m0 0l-3 9a5.002 5.002 0 006.001 0M6 7l3 9M6 7l6-2m6 2l3-1m-3 1l-3 9a5.002 5.002 0 006.001 0M18 7l3 9m-3-9l-6-2m0-2v2m0 16V5m0 16H9m3 0h3" />
              </svg>
            </div>
            <span className="text-white font-semibold">LexAI</span>
          </div>
          <p className="text-navy-400 text-sm">
            © 2024 LexAI. AI-Powered Legal Practice Management.
          </p>
        </div>
      </footer>
    </div>
  );
}
