import { ArrowUpRight, CheckCircle2 } from 'lucide-react';
import { Link } from 'react-router-dom';
import { DEFAULT_WA } from '../lib/constants';
import { useReveal } from '../lib/hooks';

type ServiceType = 'website' | 'ecommerce' | 'systems';

const content = {
  website: {
    eyebrow: 'Website Design in Kenya',
    title: 'Professional business websites designed to earn customer trust',
    intro: 'Avelixa plans, designs and develops responsive business websites for organisations in Kenya. Give customers a clear place to understand your services, explore your work and contact your team.',
    benefits: ['A design shaped around your business and audience', 'Responsive layouts for phones, tablets and computers', 'Clear service information and calls to action', 'Search-friendly page structure and useful metadata', 'A straightforward route for customers to contact you'],
    sections: [
      ['Who this is for', 'Small and growing businesses, professionals, schools and organisations that need a credible online presence.'],
      ['What the process covers', 'We discuss your goals and content, plan the page structure, design the experience, build the website and prepare it for launch.'],
      ['Designed around your customers', 'Your website should make it easy for visitors to understand what you offer and take the next step, whether that is calling, messaging or requesting information.'],
    ],
  },
  ecommerce: {
    eyebrow: 'E-commerce Website Development in Kenya',
    title: 'Bring your products online with an e-commerce website',
    intro: 'Avelixa develops online shopping experiences for Kenyan businesses that want to present products clearly and make it easier for customers to enquire or buy online.',
    benefits: ['Product and category presentation', 'Mobile-friendly shopping experience', 'Clear product details and customer enquiry paths', 'A layout built around your catalogue and brand', 'Room to expand your online sales experience'],
    sections: [
      ['Who this is for', 'Retailers, boutiques, wholesalers and product-based businesses preparing to sell or showcase products online.'],
      ['Plan the right store', 'We establish your catalogue structure, product information, customer journey and the features your business needs before development.'],
      ['A practical customer journey', 'Help shoppers discover products, understand what is available and reach your business through a clear next step. Payment and delivery integrations are scoped to each project.'],
    ],
  },
  systems: {
    eyebrow: 'Custom Business Systems in Kenya',
    title: 'Custom web applications and portals for everyday business operations',
    intro: 'Avelixa builds tailored web applications, client portals and management systems for organisations that need more than a brochure website.',
    benefits: ['Custom workflows based on your operating needs', 'Client, staff or partner portal experiences', 'Centralised enquiry and information flows', 'Role-based access where required', 'A foundation that can evolve with your organisation'],
    sections: [
      ['Who this is for', 'Businesses, schools, membership organisations and service providers that need to organise information, users or recurring workflows.'],
      ['Start with the workflow', 'We map the people involved, the information they need and the actions each role should be able to complete.'],
      ['Built to fit the organisation', 'The scope, integrations, permissions and ongoing support are discussed before implementation so the system fits the real process.'],
    ],
  },
} satisfies Record<ServiceType, {
  eyebrow: string; title: string; intro: string; benefits: string[]; sections: [string, string][];
}>;

export default function ServiceLandingPage({ type }: { type: ServiceType }) {
  useReveal();
  const page = content[type];
  return (
    <article className="relative pt-32 pb-28 page-tint">
      <div className="max-w-6xl mx-auto px-6">
        <header className="max-w-4xl mb-16" data-reveal>
          <p className="text-xs font-semibold uppercase tracking-widest text-accent-400 mb-4">{page.eyebrow}</p>
          <h1 className="font-display font-bold text-4xl sm:text-6xl text-white tracking-tight leading-tight">{page.title}</h1>
          <p className="mt-6 text-lg text-gray-400 leading-relaxed max-w-3xl">{page.intro}</p>
          <div className="mt-8 flex flex-wrap gap-4">
            <a href={DEFAULT_WA} target="_blank" rel="noreferrer" className="inline-flex items-center gap-2 rounded-full bg-gradient-to-r from-accent-400 to-brand-500 px-7 py-4 font-semibold text-ink-950">Discuss your project <ArrowUpRight className="w-4 h-4" /></a>
            <Link to="/pricing" className="inline-flex items-center gap-2 rounded-full glass px-7 py-4 text-white">View pricing</Link>
          </div>
        </header>
        <section className="grid md:grid-cols-2 gap-4 mb-16" aria-label="Service benefits">
          {page.benefits.map((benefit) => <div key={benefit} className="glass rounded-2xl p-5 flex gap-3 text-gray-200"><CheckCircle2 className="w-5 h-5 text-accent-400 shrink-0 mt-0.5" /><span>{benefit}</span></div>)}
        </section>
        <section className="grid md:grid-cols-3 gap-5 mb-16">
          {page.sections.map(([heading, body]) => <div key={heading} className="glass rounded-2xl p-7" data-reveal><h2 className="font-display text-xl font-semibold text-white mb-3">{heading}</h2><p className="text-gray-400 leading-relaxed">{body}</p></div>)}
        </section>
        <nav aria-label="Related Avelixa services" className="flex flex-wrap gap-x-6 gap-y-3 border-t border-white/10 pt-8">
          <Link className="text-accent-400 hover:text-accent-300" to="/services">All services</Link>
          <Link className="text-accent-400 hover:text-accent-300" to="/work">Our work</Link>
          <Link className="text-accent-400 hover:text-accent-300" to="/contact">Contact Avelixa</Link>
          <Link className="text-accent-400 hover:text-accent-300" to="/connectors">Become a Connector</Link>
        </nav>
      </div>
    </article>
  );
}
