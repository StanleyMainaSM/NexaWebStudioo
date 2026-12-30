import { useEffect } from 'react';
import { useLocation } from 'react-router-dom';

const SITE_URL = 'https://www.avelixa.co.ke';
const SITE_NAME = 'Avelixa';
const DEFAULT_IMAGE = `${SITE_URL}/og-image.jpg`;
const BRAND_LOGO = `${SITE_URL}/pwa-512x512.png`;

type PageSeo = {
  title: string;
  description: string;
  path: string;
  image?: string;
  noIndex?: boolean;
  type?: 'website' | 'article';
};

const SEO_PAGES: Record<string, PageSeo> = {
  '/': {
    title: 'Website Design & Development in Kenya | Avelixa',
    description:
      'Avelixa designs and develops professional, mobile-friendly business websites, online stores and custom digital systems in Kenya. Explore services, projects and pricing.',
    path: '/',
  },

  '/services': {
    title: 'Website Design & Development Services in Kenya | Avelixa',
    description:
      'Explore Avelixa services: business website design, custom web development, e-commerce stores, responsive UI/UX, search optimisation and website performance in Kenya.',
    path: '/services',
  },

  '/website-design-kenya': {
    title: 'Website Design in Kenya for Businesses | Avelixa',
    description:
      'Get a professional, mobile-friendly business website in Kenya. Avelixa creates custom websites that explain your services, build customer trust and generate enquiries.',
    path: '/website-design-kenya',
  },

  '/ecommerce-website-development-kenya': {
    title: 'E-commerce Website Development in Kenya | Avelixa',
    description:
      'Launch an online store with Avelixa. Explore e-commerce website development in Kenya, product catalogues, responsive shopping experiences and customer enquiry flows.',
    path: '/ecommerce-website-development-kenya',
  },

  '/business-systems-kenya': {
    title: 'Custom Business Systems & Web Applications in Kenya | Avelixa',
    description:
      'Avelixa builds custom web applications, client portals and business management systems in Kenya to help organisations manage enquiries, workflows and operations online.',
    path: '/business-systems-kenya',
  },

  '/work': {
    title: 'Website Design Portfolio & Projects | Avelixa Kenya',
    description:
      'Explore websites and digital projects created by Avelixa for businesses looking to attract customers, build credibility, and grow online.',
    path: '/work',
  },

  '/about': {
    title: 'About Avelixa — Web Design Agency in Kenya',
    description:
      'Learn about Avelixa, a Kenya-based web design and development studio focused on building modern websites that help businesses grow.',
    path: '/about',
  },

  '/pricing': {
    title: 'Website Design Pricing in Kenya | Avelixa',
    description:
      'View Avelixa website design and development packages for businesses in Kenya. Choose a professional website package built around your business goals.',
    path: '/pricing',
  },

  '/reviews': {
    title: 'Avelixa Reviews & Client Testimonials',
    description:
      'Read reviews and testimonials from clients who have worked with Avelixa on professional websites and digital projects.',
    path: '/reviews',
  },

  '/contact': {
    title: 'Contact Avelixa — Get a Website for Your Business',
    description:
      'Contact Avelixa to discuss your business website, web design, development, e-commerce, SEO, or digital project in Kenya.',
    path: '/contact',
  },

  '/connectors': {
    title: 'Avelixa Connector Programme | Referral Opportunity in Kenya',
    description:
      'Discover Avelixa’s Connector programme in Kenya. Refer businesses seeking websites and digital solutions and earn 20% commission on eligible successful projects. Apply online.',
    path: '/connectors',
  },

  '/connector-apply': {
    title: 'Apply for Avelixa Connector Opportunities in Kenya | Avelixa',
    description:
      'Apply to join Avelixa as an independent business Connector in Kenya. Refer businesses, support business development through qualified introductions, and earn commission on eligible successful projects. This is not salaried employment.',
    path: '/connector-apply',
  },
};

function setMeta(
  attribute: 'name' | 'property',
  key: string,
  content: string,
) {
  let element = document.head.querySelector(
    `meta[${attribute}="${key}"]`,
  ) as HTMLMetaElement | null;

  if (!element) {
    element = document.createElement('meta');
    element.setAttribute(attribute, key);
    document.head.appendChild(element);
  }

  element.setAttribute('content', content);
}

function removeMeta(attribute: 'name' | 'property', key: string) {
  const element = document.head.querySelector(
    `meta[${attribute}="${key}"]`,
  );

  element?.remove();
}

function setCanonical(url: string) {
  let element = document.head.querySelector(
    'link[rel="canonical"]',
  ) as HTMLLinkElement | null;

  if (!element) {
    element = document.createElement('link');
    element.setAttribute('rel', 'canonical');
    document.head.appendChild(element);
  }

  element.setAttribute('href', url);
}

function setStructuredData(
  id: string,
  data: Record<string, unknown>,
) {
  let element = document.head.querySelector(
    `script[data-seo-id="${id}"]`,
  ) as HTMLScriptElement | null;

  if (!element) {
    element = document.createElement('script');
    element.type = 'application/ld+json';
    element.setAttribute('data-seo-id', id);
    document.head.appendChild(element);
  }

  element.textContent = JSON.stringify(data);
}

function removeStructuredData(id: string) {
  const element = document.head.querySelector(
    `script[data-seo-id="${id}"]`,
  );

  element?.remove();
}

export default function SEO() {
  const location = useLocation();

  useEffect(() => {
    const page = SEO_PAGES[location.pathname];

    const isPortal =
      location.pathname === '/login' ||
      location.pathname.startsWith('/portal');

    /*
     * Private application pages must never be indexed.
     */
    if (isPortal || !page) {
      document.title = `${SITE_NAME} Portal`;

      setMeta(
        'name',
        'robots',
        'noindex, nofollow, noarchive, nosnippet',
      );

      setMeta(
        'name',
        'googlebot',
        'noindex, nofollow, noarchive, nosnippet',
      );

      removeMeta('name', 'description');

      removeMeta('property', 'og:type');
      removeMeta('property', 'og:title');
      removeMeta('property', 'og:description');
      removeMeta('property', 'og:url');
      removeMeta('property', 'og:image');
      removeMeta('property', 'og:image:alt');

      removeMeta('name', 'twitter:card');
      removeMeta('name', 'twitter:title');
      removeMeta('name', 'twitter:description');
      removeMeta('name', 'twitter:image');
      removeMeta('name', 'twitter:image:alt');

      removeStructuredData('website');
      removeStructuredData('organization');
      removeStructuredData('services');
      removeStructuredData('service');
      removeStructuredData('reviews');

      return;
    }

    const canonicalUrl = `${SITE_URL}${page.path}`;
    const image = page.image || DEFAULT_IMAGE;

    document.title = page.title;

    /*
     * Basic SEO
     */
    setMeta('name', 'description', page.description);

    setMeta(
      'name',
      'robots',
      page.noIndex
        ? 'noindex, nofollow, noarchive'
        : 'index, follow, max-image-preview:large, max-snippet:-1, max-video-preview:-1',
    );

    setMeta(
      'name',
      'googlebot',
      page.noIndex
        ? 'noindex, nofollow, noarchive'
        : 'index, follow, max-image-preview:large, max-snippet:-1, max-video-preview:-1',
    );

    /*
     * Open Graph
     */
    setMeta(
      'property',
      'og:type',
      page.type || 'website',
    );

    setMeta(
      'property',
      'og:site_name',
      SITE_NAME,
    );

    setMeta(
      'property',
      'og:title',
      page.title,
    );

    setMeta(
      'property',
      'og:description',
      page.description,
    );

    setMeta(
      'property',
      'og:url',
      canonicalUrl,
    );

    setMeta(
      'property',
      'og:image',
      image,
    );

    setMeta(
      'property',
      'og:image:alt',
      page.title,
    );

    setMeta(
      'property',
      'og:locale',
      'en_KE',
    );

    /*
     * Twitter / X
     */
    setMeta(
      'name',
      'twitter:card',
      'summary_large_image',
    );

    setMeta(
      'name',
      'twitter:title',
      page.title,
    );

    setMeta(
      'name',
      'twitter:description',
      page.description,
    );

    setMeta(
      'name',
      'twitter:image',
      image,
    );

    setMeta(
      'name',
      'twitter:image:alt',
      page.title,
    );

    /*
     * Canonical URL
     */
    setCanonical(canonicalUrl);

    /*
     * Website structured data
     */
    setStructuredData('website', {
      '@context': 'https://schema.org',
      '@type': 'WebSite',
      '@id': `${SITE_URL}/#website`,
      name: SITE_NAME,
      url: SITE_URL,
      description:
        'Avelixa — Web Design & Development in Kenya',
      publisher: {
        '@id': `${SITE_URL}/#organization`,
      },
      inLanguage: 'en-KE',
    });

    /*
     * Organization structured data.
     * The same current brand asset used by the PWA is exposed here
     * so search engines receive one consistent Avelixa logo signal.
     */
    setStructuredData('organization', {
      '@context': 'https://schema.org',
      '@type': 'Organization',
      '@id': `${SITE_URL}/#organization`,
      name: SITE_NAME,
      url: SITE_URL,
      logo: {
        '@type': 'ImageObject',
        '@id': `${SITE_URL}/#logo`,
        url: BRAND_LOGO,
        contentUrl: BRAND_LOGO,
        caption: 'Avelixa logo',
      },
      image: BRAND_LOGO,
      description:
        'Avelixa builds modern, high-converting websites for businesses in Kenya.',
      email: 'contact@avelixa.co.ke',
      telephone: '+254100601060',
      areaServed: {
        '@type': 'Country',
        name: 'Kenya',
      },
      sameAs: [
        'https://www.instagram.com/avelixa_hq/',
        'https://www.facebook.com/share/1FJM6v5SfN/',
      ],
    });

    /*
     * Services structured data
     */
    if (location.pathname === '/services') {
      setStructuredData('services', {
        '@context': 'https://schema.org',
        '@type': 'ItemList',
        name: 'Avelixa Web Design & Development Services',
        url: canonicalUrl,
        itemListElement: [
          'Web Development',
          'UI / UX Design',
          'Responsive Design',
          'SEO Optimization',
          'E-Commerce',
          'Website Performance',
        ].map((name, index) => ({
          '@type': 'ListItem',
          position: index + 1,
          name,
        })),
      });
    } else {
      removeStructuredData('services');
    }

    const serviceNames: Record<string, string> = {
      '/website-design-kenya': 'Business website design and development',
      '/ecommerce-website-development-kenya': 'E-commerce website development',
      '/business-systems-kenya': 'Custom business systems and web applications',
    };

    if (serviceNames[location.pathname]) {
      setStructuredData('service', {
        '@context': 'https://schema.org',
        '@type': 'Service',
        name: serviceNames[location.pathname],
        serviceType: serviceNames[location.pathname],
        description: page.description,
        provider: { '@id': `${SITE_URL}/#organization` },
        areaServed: { '@type': 'Country', name: 'Kenya' },
        url: canonicalUrl,
      });
    } else {
      removeStructuredData('service');
    }

    /*
     * Reviews page structured data.
     *
     * The actual approved reviews are loaded by the Reviews page.
     * We intentionally do not manufacture review/rating values here.
     */
    removeStructuredData('reviews');
  }, [location.pathname]);

  return null;
}