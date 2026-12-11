import { useMemo, useRef } from "react";
import { ScrollView, useWindowDimensions } from "react-native";
import { router } from "expo-router";
import Head from "expo-router/head";
import { getHomeRouteForRoleFamily, getRoleFamily, useAuth } from "../../lib/auth";
import { breakpoints } from "../../lib/theme";
import { pageDescription, pageKeywords, pageTitle, zones } from "./content";
import { useReducedMotionPreference } from "./hooks";
import {
  BenefitsSection,
  CtaSection,
  Footer,
  Hero,
  ServicesSection,
  StatsRow,
  StepsSection,
  TopBar,
  UseCasesSection,
  type LandingLayout,
} from "./sections";
import { styles } from "./styles";

function useLandingLayout(): LandingLayout {
  const { width } = useWindowDimensions();
  const isPhone = width < breakpoints.phone;
  const isDesktop = width >= breakpoints.desktop;
  return { isPhone, isDesktop, isTablet: !isPhone && !isDesktop, pad: width < 420 ? 20 : isPhone ? 24 : isDesktop ? 48 : 32 };
}

function useCanonicalUrl() {
  const configured = process.env.EXPO_PUBLIC_SITE_URL?.replace(/\/$/, "");
  const runtime = typeof window !== "undefined" ? window.location.origin : undefined;
  const site = configured ?? runtime;
  return site ? `${site}/` : undefined;
}

function LandingHead({ canonicalUrl }: { canonicalUrl?: string }) {
  const structuredData = useMemo(
    () => ({
      "@context": "https://schema.org",
      "@type": "ProfessionalService",
      name: "Soluciones Upegui",
      description: pageDescription,
      telephone: "+57 3167091800",
      email: "solucionesupegui@gmail.com",
      areaServed: zones,
      serviceType: ["Encomiendas empresariales", "Tramites y radicaciones", "Gestion documental", "Apoyo operativo bajo demanda"],
      ...(canonicalUrl ? { url: canonicalUrl } : {}),
    }),
    [canonicalUrl],
  );

  return (
    <Head>
      <title>{pageTitle}</title>
      <meta name="description" content={pageDescription} />
      <meta name="keywords" content={pageKeywords} />
      <meta name="robots" content="index,follow,max-image-preview:large,max-snippet:-1,max-video-preview:-1" />
      <meta name="theme-color" content="#05342E" />
      <meta property="og:type" content="website" />
      <meta property="og:title" content={pageTitle} />
      <meta property="og:description" content={pageDescription} />
      <meta property="og:locale" content="es_CO" />
      {canonicalUrl ? <meta property="og:url" content={canonicalUrl} /> : null}
      <meta name="twitter:card" content="summary_large_image" />
      <meta name="twitter:title" content={pageTitle} />
      <meta name="twitter:description" content={pageDescription} />
      {canonicalUrl ? <link rel="canonical" href={canonicalUrl} /> : null}
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(structuredData) }} />
    </Head>
  );
}

export function LandingScreen() {
  const layout = useLandingLayout();
  const { status, user } = useAuth();
  const reducedMotion = useReducedMotionPreference();
  const canonicalUrl = useCanonicalUrl();
  const panelHref = status === "authenticated" && user ? getHomeRouteForRoleFamily(getRoleFamily(user.role?.code)) : null;

  const scrollRef = useRef<ScrollView>(null);
  const servicesY = useRef(0);

  const goToServices = () => scrollRef.current?.scrollTo({ y: Math.max(servicesY.current - 24, 0), animated: !reducedMotion });
  const goToLogin = () => router.push("/(auth)/login");
  const goToAccount = () => router.push((panelHref ?? "/(auth)/register-company") as never);

  return (
    <>
      <LandingHead canonicalUrl={canonicalUrl} />
      <ScrollView ref={scrollRef} style={styles.screen} contentContainerStyle={styles.screenContent}>
        <Hero layout={layout} animate={!reducedMotion} onServices={goToServices}>
          <TopBar layout={layout} panelHref={panelHref} onLogin={goToLogin} onAccount={goToAccount} onServices={goToServices} />
        </Hero>
        <StatsRow layout={layout} />
        <ServicesSection layout={layout} onLayoutY={(y) => (servicesY.current = y)} />
        <BenefitsSection layout={layout} />
        <UseCasesSection layout={layout} />
        <StepsSection layout={layout} />
        <CtaSection layout={layout} panelHref={panelHref} onAccount={goToAccount} />
        <Footer layout={layout} />
      </ScrollView>
    </>
  );
}
