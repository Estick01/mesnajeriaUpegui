import { useEffect, useMemo, useRef } from "react";
import { Image, Platform, Pressable, ScrollView, Text, View, useWindowDimensions } from "react-native";
import { router } from "expo-router";
import Head from "expo-router/head";
import MaterialCommunityIcons from "@expo/vector-icons/MaterialCommunityIcons";
import { gsap } from "gsap";
import { getHomeRouteForRoleFamily, getRoleFamily, useAuth } from "../../lib/auth";
import { getResponsiveLayout } from "../../lib/theme";
import { brandLogo, ctaPhoto, heroPhoto } from "./assets";
import { BenefitCard, Reveal, SectionHeader, ServiceCard, StepCard, UseCaseCard } from "./components";
import { benefits, heroSignals, pageDescription, pageKeywords, pageTitle, services, stats, steps, useCases, zones } from "./content";
import { useReducedMotionPreference } from "./hooks";
import { palette, webHoverTransition } from "./tokens";
import { openUrl } from "./utils";
import { styles } from "./styles";

export function LandingScreen() {
  const { width } = useWindowDimensions();
  const responsive = getResponsiveLayout(width);
  const { status, user } = useAuth();
  const prefersReducedMotion = useReducedMotionPreference();
  const configuredSiteUrl = process.env.EXPO_PUBLIC_SITE_URL?.replace(/\/$/, "");
  const runtimeSiteUrl = typeof window !== "undefined" ? window.location.origin : undefined;
  const siteUrl = configuredSiteUrl ?? runtimeSiteUrl;
  const canonicalUrl = siteUrl ? `${siteUrl}/` : undefined;
  const panelHref =
    status === "authenticated" && user ? getHomeRouteForRoleFamily(getRoleFamily(user.role?.code)) : null;

  const headerRef = useRef<any>(null);
  const copyRef = useRef<any>(null);
  const panelRef = useRef<any>(null);
  const scrollRef = useRef<any>(null);
  const servicesSectionOffset = useRef(0);

  useEffect(() => {
    if (prefersReducedMotion || Platform.OS !== "web") {
      return;
    }

    const nodes = [headerRef.current, copyRef.current, panelRef.current].filter(Boolean);
    if (!nodes.length) return;

    gsap.set(nodes, { autoAlpha: 0, y: 26 });
    const timeline = gsap.timeline({ defaults: { ease: "power3.out" } });
    timeline
      .to(headerRef.current, { autoAlpha: 1, y: 0, duration: 0.5 })
      .to(copyRef.current, { autoAlpha: 1, y: 0, duration: 0.82 }, 0.08)
      .to(panelRef.current, { autoAlpha: 1, y: 0, duration: 0.9 }, 0.18);

    return () => {
      timeline.kill();
    };
  }, [prefersReducedMotion]);

  const structuredData = useMemo(
    () => ({
      "@context": "https://schema.org",
      "@type": "ProfessionalService",
      name: "Soluciones Upegui",
      description: pageDescription,
      telephone: "+57 3167091800",
      email: "solucionesupegui@gmail.com",
      areaServed: zones,
      serviceType: [
        "Mandados empresariales",
        "Tramites y radicaciones",
        "Gestion documental",
        "Apoyo operativo bajo demanda",
      ],
      ...(canonicalUrl ? { url: canonicalUrl } : {}),
    }),
    [canonicalUrl],
  );

  const heroTitleMetrics = responsive.isDesktop
    ? { fontSize: 72, lineHeight: 72 }
    : responsive.isTablet
      ? { fontSize: 58, lineHeight: 58 }
      : { fontSize: 42, lineHeight: 44 };

  return (
    <>
      <Head>
        <title>{pageTitle}</title>
        <meta name="description" content={pageDescription} />
        <meta name="keywords" content={pageKeywords} />
        <meta name="robots" content="index,follow,max-image-preview:large,max-snippet:-1,max-video-preview:-1" />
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

      <ScrollView ref={scrollRef} style={styles.screen} contentContainerStyle={styles.screenContent}>
        <View style={styles.pageBackdrop} pointerEvents="none">
          <Image source={heroPhoto} style={styles.pageBackdropImage} resizeMode="cover" accessibilityIgnoresInvertColors />
          <View style={styles.pageBackdropOverlay} />
          <View style={styles.pageBackdropGlowA} />
          <View style={styles.pageBackdropGlowB} />
        </View>

        <View style={styles.heroSection}>
          <View style={styles.heroGlowTop} pointerEvents="none" />
          <View style={styles.heroGlowBottom} pointerEvents="none" />
          <View style={styles.heroRingSmall} pointerEvents="none" />
          <View style={styles.heroRingLarge} pointerEvents="none" />
          <View style={[styles.container, { paddingHorizontal: responsive.screenPadding }]}>
            <View ref={headerRef} style={styles.topbar}>
              <View style={styles.brandCluster}>
                <Image
                  source={brandLogo}
                  style={styles.brandLogo}
                  resizeMode="contain"
                />
                <View>
                  <Text style={styles.brandName}>SOLUCIONES UPEGUI</Text>
                  <Text style={styles.brandTag}>Mandados empresariales y operación en campo</Text>
                </View>
              </View>

              <View style={[styles.topActions, !responsive.isDesktop && styles.topActionsWrap]}>
                <Pressable
                  style={({ hovered, pressed }: any) => [
                    styles.topGhostButton,
                    webHoverTransition,
                    hovered && styles.buttonGhostHover,
                    pressed && styles.pressState,
                  ]}
                  onPress={() => router.push("/(auth)/login")}
                >
                  <Text style={styles.topGhostButtonText}>{panelHref ? "Cambiar usuario" : "Ingresar"}</Text>
                </Pressable>
                <Pressable
                  style={({ hovered, pressed }: any) => [
                    styles.topPrimaryButton,
                    webHoverTransition,
                    hovered && styles.buttonPrimaryHover,
                    pressed && styles.pressState,
                  ]}
                  onPress={() => router.push(panelHref ?? "/(auth)/register-company")}
                >
                  <Text style={styles.topPrimaryButtonText}>{panelHref ? "Ir al panel" : "Crear cuenta empresa"}</Text>
                </Pressable>
              </View>
            </View>

            <View style={[styles.heroBody, responsive.isDesktop && styles.heroBodyDesktop]}>
              <View ref={copyRef} style={styles.heroCopyColumn}>
                <View style={styles.heroLabelRow}>
                  <View style={styles.heroLabelLine} />
                  <Text style={styles.heroLabel}>
                    OPERACION CORPORATIVA · DILIGENCIAS EMPRESARIALES · TRAZABILIDAD
                  </Text>
                </View>

                <Text style={styles.heroEyebrow}>Medellin y Valle de Aburra</Text>
                <Text style={[styles.heroTitle, heroTitleMetrics]}>Operacion corporativa en campo, sin friccion.</Text>
                <Text style={styles.heroDescription}>
                  Gestiona mandados, diligencias, tramites y documentacion empresarial desde un solo lugar, con
                  trazabilidad, evidencia y control en cada gestion.
                </Text>

                <View style={[styles.heroButtonRow, !responsive.isDesktop && styles.heroButtonColumn]}>
                  <Pressable
                    style={({ hovered, pressed }: any) => [
                      styles.primaryButton,
                      webHoverTransition,
                      hovered && styles.buttonPrimaryHover,
                      pressed && styles.pressState,
                    ]}
                    onPress={() => openUrl("https://wa.me/573167091800")}
                  >
                    <Text style={styles.primaryButtonText}>Solicitar una diligencia</Text>
                  </Pressable>
                  <Pressable
                    style={({ hovered, pressed }: any) => [
                      styles.secondaryButton,
                      webHoverTransition,
                      hovered && styles.buttonGhostHover,
                      pressed && styles.pressState,
                    ]}
                    onPress={() => scrollRef.current?.scrollTo({ y: Math.max(servicesSectionOffset.current - 32, 0), animated: true })}
                  >
                    <Text style={styles.secondaryButtonText}>Ver servicios</Text>
                  </Pressable>
                </View>

                <View style={[styles.signalGrid, responsive.isDesktop && styles.signalGridDesktop]}>
                  {heroSignals.map((item) => (
                    <Pressable
                      key={item.label}
                      style={({ hovered, pressed }: any) => [
                        styles.signalCard,
                        webHoverTransition,
                        hovered && styles.cardHoverSoft,
                        pressed && styles.pressState,
                      ]}
                    >
                      <View style={styles.signalIconWrap}>
                        <MaterialCommunityIcons name={item.icon} size={18} color={palette.navyDeep} />
                      </View>
                      <Text style={styles.signalLabel}>{item.label}</Text>
                      <Text style={styles.signalValue}>{item.value}</Text>
                    </Pressable>
                  ))}
                </View>
              </View>

              <View ref={panelRef} style={styles.heroPanelColumn}>
                <View style={styles.heroPanel}>
                  <Image source={heroPhoto} style={styles.heroPanelImage} resizeMode="cover" />
                  <View style={styles.heroPanelImageOverlay} />

                  <View style={styles.heroPanelTopCard}>
                    <Text style={styles.heroPanelTopLabel}>Vista ejecutiva</Text>
                    <Text style={styles.heroPanelTopTitle}>Operacion empresarial bajo control</Text>
                    <Text style={styles.heroPanelTopText}>
                      Mandados, diligencias y documentos con trazabilidad, responsable visible y cierre verificable.
                    </Text>
                  </View>

                  <View style={styles.heroPanelDashboard}>
                    <View style={styles.dashboardRow}>
                      <Text style={styles.dashboardLabel}>Solicitud</Text>
                      <Text style={styles.dashboardValueAccent}>SU-2841</Text>
                    </View>
                    <View style={styles.dashboardRow}>
                      <Text style={styles.dashboardLabel}>Estado</Text>
                      <Text style={styles.dashboardValue}>En gestion</Text>
                    </View>
                    <View style={styles.dashboardRow}>
                      <Text style={styles.dashboardLabel}>Responsable</Text>
                      <Text style={styles.dashboardValue}>Operador asignado</Text>
                    </View>
                    <View style={styles.dashboardRow}>
                      <Text style={styles.dashboardLabel}>Cierre estimado</Text>
                      <Text style={styles.dashboardValue}>Hoy 4:30 PM</Text>
                    </View>
                  </View>

                  <View style={styles.heroPanelBottomStrip}>
                    <View style={styles.heroPanelMetric}>
                      <Text style={styles.heroPanelMetricValue}>Trazable</Text>
                      <Text style={styles.heroPanelMetricLabel}>operacion</Text>
                    </View>
                    <View style={styles.heroPanelMetricDivider} />
                    <View style={styles.heroPanelMetric}>
                      <Text style={styles.heroPanelMetricValue}>Agil</Text>
                      <Text style={styles.heroPanelMetricLabel}>respuesta</Text>
                    </View>
                    <View style={styles.heroPanelMetricDivider} />
                    <View style={styles.heroPanelMetric}>
                      <Text style={styles.heroPanelMetricValue}>Evidencia</Text>
                      <Text style={styles.heroPanelMetricLabel}>de cierre</Text>
                    </View>
                  </View>
                </View>
              </View>
            </View>
          </View>
        </View>

        <View style={[styles.statsSection, styles.container, { paddingHorizontal: responsive.screenPadding }]}>
          <View style={[styles.statsGrid, responsive.isDesktop && styles.statsGridDesktop]}>
            {stats.map((stat, index) => (
              <Reveal key={stat.label} delay={index * 0.05} disabled={prefersReducedMotion} style={styles.flexReveal}>
                <Pressable
                  style={({ hovered, pressed }: any) => [
                    styles.statCard,
                    webHoverTransition,
                    hovered && styles.cardHover,
                    pressed && styles.pressState,
                  ]}
                >
                  <Text style={styles.statValue}>{stat.value}</Text>
                  <Text style={styles.statLabel}>{stat.label}</Text>
                </Pressable>
              </Reveal>
            ))}
          </View>
        </View>

        <View
          style={[styles.section, styles.container, { paddingHorizontal: responsive.screenPadding }]}
          onLayout={(event) => {
            servicesSectionOffset.current = event.nativeEvent.layout.y;
          }}
        >
          <SectionHeader
            eyebrow="Servicios principales"
            title="Una sola operacion para pedir, ejecutar y cerrar mandados empresariales."
            copy="La plataforma conecta empresas con una persona en campo para resolver encargos, tramites, recogidas y soportes con control visible."
          />

          <View style={[styles.servicesGrid, responsive.isDesktop && styles.servicesGridDesktop]}>
            {services.map((service, index) => (
              <Reveal
                key={service.title}
                delay={index * 0.07}
                disabled={prefersReducedMotion}
                style={[styles.serviceReveal, responsive.isDesktop && styles.serviceRevealDesktop]}
              >
                <ServiceCard
                  title={service.title}
                  description={service.description}
                  bullets={service.bullets}
                  icon={service.icon}
                  featured={index === 0}
                />
              </Reveal>
            ))}
          </View>
        </View>

        <View style={styles.altSection}>
          <View style={styles.altGlow} pointerEvents="none" />
          <View style={[styles.section, styles.container, { paddingHorizontal: responsive.screenPadding }]}>
            <View style={[styles.benefitLayout, responsive.isDesktop && styles.benefitLayoutDesktop]}>
              <View style={styles.benefitLeadColumn}>
                <SectionHeader
                  eyebrow="Beneficios para empresas"
                  title="Mas claridad para el cliente. Menos carga para tu operacion."
                  copy="Cada solicitud se gestiona con una vista corporativa y simple: lo importante primero, sin lenguaje tecnico innecesario."
                />

                <View style={styles.leadPanel}>
                  <Text style={styles.leadPanelLabel}>Propuesta central</Text>
                  <Text style={styles.leadPanelTitle}>Operacion corporativa en campo con respuesta, cumplimiento y trazabilidad.</Text>
                  <Text style={styles.leadPanelCopy}>
                    Soluciones Upegui coordina gestiones empresariales para multiples tipos de clientes sin reducir el
                    producto a una sola linea de servicio.
                  </Text>
                </View>
              </View>

              <View style={[styles.benefitsGrid, responsive.isTablet && styles.benefitsGridTablet]}>
                {benefits.map((benefit, index) => (
                  <Reveal
                    key={benefit.title}
                    delay={index * 0.06}
                    disabled={prefersReducedMotion}
                    style={[styles.benefitReveal, responsive.isTablet && styles.benefitRevealTablet]}
                  >
                    <BenefitCard title={benefit.title} text={benefit.text} icon={benefit.icon} />
                  </Reveal>
                ))}
              </View>
            </View>
          </View>
        </View>

        <View style={[styles.section, styles.container, { paddingHorizontal: responsive.screenPadding }]}>
          <SectionHeader
            eyebrow="Como funciona"
            title="Simple para quien solicita. Claro para quien necesita control."
            copy="El flujo se entiende rapido: pedir, ejecutar, dar seguimiento y cerrar con evidencia."
            center
          />

          <View style={[styles.stepsGrid, responsive.isDesktop && styles.stepsGridDesktop]}>
            {steps.map((step, index) => (
              <Reveal key={step.number} delay={index * 0.08} disabled={prefersReducedMotion} style={styles.flexReveal}>
                <StepCard number={step.number} title={step.title} text={step.text} />
              </Reveal>
            ))}
          </View>
        </View>

        <View style={styles.darkSection}>
          <View style={[styles.section, styles.container, { paddingHorizontal: responsive.screenPadding }]}>
            <View style={[styles.trustLayout, responsive.isDesktop && styles.trustLayoutDesktop]}>
              <View style={styles.trustLeadColumn}>
                <SectionHeader
                  eyebrow="Casos de uso"
                  title="Un mismo aliado para distintas necesidades empresariales."
                  copy="Desde tramites ante entidades hasta mandados urgentes y gestion documental, la operacion responde con el mismo nivel de control."
                  inverse
                />

                <View style={styles.zoneWrap}>
                  {zones.map((zone) => (
                    <View key={zone} style={styles.zonePill}>
                      <Text style={styles.zonePillText}>{zone}</Text>
                    </View>
                  ))}
                </View>
              </View>

              <View style={[styles.testimonialGrid, responsive.isDesktop && styles.testimonialGridDesktop]}>
                {useCases.map((item, index) => (
                  <Reveal key={item.title} delay={index * 0.08} disabled={prefersReducedMotion} style={styles.flexReveal}>
                    <UseCaseCard title={item.title} text={item.text} tag={item.tag} dark={index === 0} />
                  </Reveal>
                ))}
              </View>
            </View>
          </View>
        </View>

        <View style={styles.ctaSection}>
          <View style={[styles.container, { paddingHorizontal: responsive.screenPadding }]}>
            <View style={[styles.ctaPanel, responsive.isDesktop && styles.ctaPanelDesktop]}>
              <View style={styles.ctaGlowTop} pointerEvents="none" />
              <View style={styles.ctaGlowBottom} pointerEvents="none" />
              <View style={styles.ctaRing} pointerEvents="none" />
              <View style={styles.ctaImageColumn}>
                <Image source={ctaPhoto} style={styles.ctaImage} resizeMode="cover" />
                <View style={styles.ctaImageOverlay} />
              </View>

              <Reveal style={styles.ctaCopyColumn} disabled={prefersReducedMotion}>
                <Text style={styles.ctaEyebrow}>CTA final</Text>
                <Text style={styles.ctaTitle}>Activa una operacion corporativa mas simple, visible y confiable.</Text>
                <Text style={styles.ctaDescription}>
                  Solicita mandados, diligencias, tramites y soporte documental desde un solo frente operativo.
                  Nosotros ejecutamos en campo y tu empresa mantiene control del avance.
                </Text>

                <View style={styles.contactList}>
                  <Pressable
                    style={({ hovered, pressed }: any) => [
                      styles.contactCard,
                      webHoverTransition,
                      hovered && styles.cardHoverDark,
                      pressed && styles.pressState,
                    ]}
                    onPress={() => openUrl("tel:+573167091800")}
                  >
                    <Text style={styles.contactLabel}>Telefono</Text>
                    <Text style={styles.contactValue}>3167091800</Text>
                  </Pressable>
                  <Pressable
                    style={({ hovered, pressed }: any) => [
                      styles.contactCard,
                      webHoverTransition,
                      hovered && styles.cardHoverDark,
                      pressed && styles.pressState,
                    ]}
                    onPress={() => openUrl("mailto:solucionesupegui@gmail.com")}
                  >
                    <Text style={styles.contactLabel}>Correo</Text>
                    <Text style={styles.contactValue}>solucionesupegui@gmail.com</Text>
                  </Pressable>
                </View>

                <View style={[styles.heroButtonRow, !responsive.isDesktop && styles.heroButtonColumn]}>
                  <Pressable
                    style={({ hovered, pressed }: any) => [
                      styles.primaryButton,
                      webHoverTransition,
                      hovered && styles.buttonPrimaryHover,
                      pressed && styles.pressState,
                    ]}
                    onPress={() => openUrl("https://wa.me/573167091800")}
                  >
                    <Text style={styles.primaryButtonText}>Solicitar una diligencia</Text>
                  </Pressable>
                  <Pressable
                    style={({ hovered, pressed }: any) => [
                      styles.secondaryButtonDark,
                      webHoverTransition,
                      hovered && styles.buttonGhostDarkHover,
                      pressed && styles.pressState,
                    ]}
                    onPress={() => router.push(panelHref ?? "/(auth)/register-company")}
                  >
                    <Text style={styles.secondaryButtonDarkText}>{panelHref ? "Ir al panel" : "Crear cuenta empresa"}</Text>
                  </Pressable>
                </View>
              </Reveal>
            </View>
          </View>
        </View>

        <View style={styles.footer}>
          <View style={[styles.container, { paddingHorizontal: responsive.screenPadding }]}>
            <Text style={styles.footerBrand}>Soluciones Upegui</Text>
            <Text style={styles.footerCopy}>Operacion corporativa en campo para empresas con trazabilidad, cumplimiento y capacidad de respuesta.</Text>
            <Text style={styles.footerCopy}>© 2026 · Todos los derechos reservados</Text>
          </View>
        </View>
      </ScrollView>
    </>
  );
}