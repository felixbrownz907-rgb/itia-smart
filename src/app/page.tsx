
const programmes = [
  {
    category: "EDUCATION",
    title: "The Future of Learning",
    description: "Explore how technology and innovation are transforming education.",
    label: "Featured",
  },
  {
    category: "BUSINESS",
    title: "Building Successful Businesses",
    description: "Practical business knowledge, entrepreneurship and leadership.",
    label: "Business Focus",
  },
  {
    category: "TECHNOLOGY",
    title: "Inside the World of AI",
    description: "Discover artificial intelligence, cybersecurity and emerging technologies.",
    label: "Technology Focus",
  },
];

const categories = [
  ["Education", "Learning, academic programmes and professional development"],
  ["Business", "Entrepreneurship, finance, leadership and the economy"],
  ["Technology", "Artificial intelligence, cybersecurity, software and innovation"],
  ["Science", "Research, discoveries and scientific developments"],
  ["Documentaries", "Real stories, knowledge and global perspectives"],
  ["Sports", "Sports news, analysis and sporting stories"],
];

export default function Home() {
  return (
    <main>
      <header className="site-header">
        <div className="container nav-content">
          <a href="#" className="brand">
            <span className="brand-mark">IT</span>
            <span>ITIA-smart <strong>TV</strong></span>
          </a>

          <nav className="main-nav">
            <a href="#home">Home</a>
            <a href="#live">Live TV</a>
            <a href="#education">Education</a>
            <a href="#business">Business</a>
            <a href="#technology">Technology</a>
            <a href="#discover">Discover</a>
          </nav>

          <a href="#live" className="nav-live">
            Watch ITIA One
          </a>
        </div>
      </header>

      <section className="hero" id="home">
        <div className="container hero-content">
          <span className="eyebrow">THE FUTURE OF INTELLIGENT TELEVISION</span>
          <h1>
            Knowledge.
            <br />
            Innovation.
            <br />
            <span>Beyond Television.</span>
          </h1>
          <p>
            A new generation of Internet television bringing together
            education, business, technology and the ideas shaping our world.
          </p>

          <div className="hero-actions">
            <a href="#live" className="primary-button">Explore ITIA One</a>
            <a href="#programmes" className="secondary-button">Explore Programmes</a>
          </div>

          <div className="hero-note">
            <span className="status-dot" />
            ITIA-smart TV — Your world of knowledge
          </div>
        </div>
      </section>

      <section className="container section" id="live">
        <div className="live-panel">
          <div>
            <span className="eyebrow">OUR FLAGSHIP CHANNEL</span>
            <h2>ITIA One</h2>
            <p>
              One destination for education, business, technology,
              documentaries and more.
            </p>
          </div>
          <div className="live-preview">
            <span className="play-symbol">▶</span>
            <span>Streaming infrastructure coming soon</span>
          </div>
        </div>
      </section>

      <section className="container section" id="programmes">
        <span className="eyebrow">WHAT'S ON ITIA</span>
        <h2 className="section-title">Featured Programmes</h2>
        <p className="section-description">
          Discover ideas, skills and stories that move the world forward.
        </p>

        <div className="programme-grid">
          {programmes.map((programme) => (
            <article className="programme-card card" key={programme.title}>
              <span className="programme-label">{programme.label}</span>
              <div className="programme-info">
                <span className="eyebrow">{programme.category}</span>
                <h3>{programme.title}</h3>
                <p>{programme.description}</p>
              </div>
            </article>
          ))}
        </div>
        <p className="muted sample-note">
          Programme titles shown are initial examples for the platform.
        </p>
      </section>

      <section className="container section" id="discover">
        <span className="eyebrow">EXPLORE OUR WORLD</span>
        <h2 className="section-title">More Than Television</h2>
        <p className="section-description">
          Our programming is built around knowledge, opportunity and discovery.
        </p>

        <div className="category-grid">
          {categories.map(([name, description]) => (
            <a
              className="category-card card"
              href={`#${name.toLowerCase()}`}
              id={name === "Education" || name === "Business" || name === "Technology"
                ? name.toLowerCase()
                : undefined}
              key={name}
            >
              <span className="category-arrow">↗</span>
              <h3>{name}</h3>
              <p>{description}</p>
            </a>
          ))}
        </div>
      </section>

      <footer className="site-footer">
        <div className="container footer-content">
          <a href="#" className="brand">
            <span className="brand-mark">IT</span>
            <span>ITIA-smart <strong>TV</strong></span>
          </a>
          <p>Intelligent television. A world of possibilities.</p>
          <span>© {new Date().getFullYear()} ITIA-smart TV.</span>
        </div>
      </footer>
    </main>
  );
}
