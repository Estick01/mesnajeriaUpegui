import type { ComponentProps } from "react";
import { Fragment } from "react";
import { Image, Pressable, Text, View } from "react-native";
import MaterialCommunityIcons from "@expo/vector-icons/MaterialCommunityIcons";
import { brandLogo, ctaPhoto, heroPhoto } from "./assets";
import { HeroScrim, LandingButton, SectionHeading, TrackingCard } from "./components";
import { benefits, heroSignals, services, stats, steps, useCases, zones } from "./content";
import { palette, webHoverTransition } from "./tokens";
import { openUrl } from "./utils";
import { styles } from "./styles";

type IconName = ComponentProps<typeof MaterialCommunityIcons>["name"];

export type LandingLayout = { isDesktop: boolean; isTablet: boolean; isPhone: boolean; pad: number };

export const WHATSAPP_URL = "https://wa.me/573167091800";
const PHONE_URL = "tel:+573167091800";
const MAIL_URL = "mailto:solucionesupegui@gmail.com";

function Container({ pad, children, style }: { pad: number; children: React.ReactNode; style?: object }) {
  return <View style={[styles.container, { paddingHorizontal: pad }, style]}>{children}</View>;
}

export function TopBar({
  layout,
  panelHref,
  onLogin,
  onAccount,
  onServices,
}: {
  layout: LandingLayout;
  panelHref: string | null;
  onLogin: () => void;
  onAccount: () => void;
  onServices: () => void;
}) {
  return (
    <View style={styles.topbar}>
      <View style={styles.brand}>
        <Image source={brandLogo} style={styles.brandLogo} resizeMode="contain" accessibilityIgnoresInvertColors />
        <View>
          <Text style={styles.brandName}>Soluciones Upegui</Text>
          {!layout.isPhone ? <Text style={styles.brandTag}>Encomiendas empresariales y operación en campo</Text> : null}
        </View>
      </View>
      <View style={styles.topActions}>
        {layout.isDesktop ? (
          <Pressable onPress={onServices} style={({ hovered }: any) => [styles.navLink, webHoverTransition, hovered && styles.navLinkHover]}>
            <Text style={styles.navLinkText}>Servicios</Text>
          </Pressable>
        ) : null}
        <LandingButton compact variant="ghostOnDeep" label={panelHref ? "Cambiar usuario" : "Ingresar"} onPress={onLogin} />
        {!layout.isPhone ? (
          <LandingButton compact variant="gold" label={panelHref ? "Ir al panel" : "Crear cuenta empresa"} onPress={onAccount} />
        ) : null}
      </View>
    </View>
  );
}

export function Hero({
  layout,
  animate,
  children,
  onServices,
}: {
  layout: LandingLayout;
  animate: boolean;
  children: React.ReactNode;
  onServices: () => void;
}) {
  const titleSize = layout.isDesktop ? 76 : layout.isTablet ? 60 : 42;
  return (
    <View style={[styles.hero, layout.isDesktop && styles.heroDesktop]}>
      <Image
        source={heroPhoto}
        style={styles.heroPhoto}
        resizeMode="cover"
        accessibilityIgnoresInvertColors
      />
      <HeroScrim vertical={!layout.isDesktop} />
      <Container pad={layout.pad} style={styles.heroInner}>
        {children}
        <View style={[styles.heroBody, layout.isDesktop && styles.heroBodyDesktop]}>
          <View style={[styles.heroCopy, layout.isDesktop && styles.heroCopyDesktop, animate && styles.enterCopy]}>
            <View style={styles.heroPlace}>
              <MaterialCommunityIcons name="map-marker-outline" size={16} color={palette.amber} />
              <Text style={styles.heroPlaceText}>Medellin y Valle de Aburra</Text>
            </View>
            <Text style={[styles.heroTitle, { fontSize: titleSize, lineHeight: Math.round(titleSize * 1.02) }]}>
              Operacion corporativa en campo, sin friccion.
            </Text>
            <Text style={styles.heroLead}>
              Gestiona encomiendas, diligencias, tramites y documentacion empresarial desde un solo lugar, con trazabilidad,
              evidencia y control en cada gestion.
            </Text>
            <View style={[styles.buttonRow, layout.isPhone && styles.buttonColumn]}>
              <LandingButton variant="gold" icon="whatsapp" label="Solicitar una diligencia" onPress={() => openUrl(WHATSAPP_URL)} />
              <LandingButton variant="ghostOnDeep" icon="arrow-down" label="Ver servicios" onPress={onServices} />
            </View>
          </View>
          <View style={[styles.heroCardSlot, layout.isDesktop && styles.heroCardSlotDesktop, animate && styles.enterCard]}>
            <TrackingCard />
          </View>
        </View>
        <View style={[styles.signalStrip, layout.isPhone && styles.signalStripColumn]}>
          {heroSignals.map((signal, index) => (
            <Fragment key={signal.label}>
              {index > 0 && !layout.isPhone ? <View style={styles.signalDivider} /> : null}
              <View style={styles.signal}>
                <MaterialCommunityIcons name={signal.icon as IconName} size={20} color={palette.amber} />
                <View>
                  <Text style={styles.signalLabel}>{signal.label}</Text>
                  <Text style={styles.signalValue}>{signal.value}</Text>
                </View>
              </View>
            </Fragment>
          ))}
        </View>
      </Container>
    </View>
  );
}

export function StatsRow({ layout }: { layout: LandingLayout }) {
  return (
    <Container pad={layout.pad}>
      <View style={[styles.stats, layout.isTablet && styles.statsWrap, layout.isPhone && styles.statsPhone]}>
        {stats.map((stat, index) => (
          <View
            key={stat.label}
            style={[
              styles.stat,
              layout.isTablet && styles.statHalf,
              layout.isPhone && styles.statRowPhone,
              index > 0 && layout.isDesktop && styles.statDivided,
              index > 0 && layout.isPhone && styles.statRowPhoneDivided,
            ]}
          >
            <Text style={[styles.statValue, layout.isPhone && styles.statValuePhone]}>{stat.value}</Text>
            <Text style={[styles.statLabel, layout.isPhone && styles.statLabelPhone]}>{stat.label}</Text>
          </View>
        ))}
      </View>
    </Container>
  );
}

export function ServicesSection({ layout, onLayoutY }: { layout: LandingLayout; onLayoutY: (y: number) => void }) {
  return (
    <View onLayout={(event) => onLayoutY(event.nativeEvent.layout.y)} style={styles.section}>
      <Container pad={layout.pad} style={[layout.isDesktop && styles.split]}>
        <View style={[layout.isDesktop && styles.splitLead]}>
          <SectionHeading
            title="Una sola operacion para pedir, ejecutar y cerrar encomiendas empresariales."
            copy="La plataforma conecta empresas con una persona en campo para resolver encargos, tramites, recogidas y soportes con control visible."
          />
        </View>
        <View style={[styles.serviceList, layout.isDesktop && styles.splitBody]}>
          {services.map((service) => (
            <View key={service.title} style={[styles.serviceRow, layout.isPhone && styles.serviceRowStack]}>
              <View style={styles.serviceIcon}>
                <MaterialCommunityIcons name={service.icon as IconName} size={24} color={palette.green} />
              </View>
              <View style={styles.serviceCopy}>
                <Text style={styles.serviceTitle}>{service.title}</Text>
                <Text style={styles.serviceText}>{service.description}</Text>
                <View style={styles.chips}>
                  {service.bullets.map((bullet) => (
                    <Text key={bullet} style={styles.chip}>{bullet}</Text>
                  ))}
                </View>
              </View>
            </View>
          ))}
        </View>
      </Container>
    </View>
  );
}

export function BenefitsSection({ layout }: { layout: LandingLayout }) {
  return (
    <View style={styles.sectionTight}>
      <Container pad={layout.pad}>
        <SectionHeading
          title="Mas claridad para el cliente. Menos carga para tu operacion."
          copy="Cada solicitud se gestiona con una vista corporativa y simple: lo importante primero, sin lenguaje tecnico innecesario."
        />
        <View style={[styles.benefitBoard, !layout.isPhone && styles.benefitBoardGrid]}>
          {benefits.map((benefit, index) => (
            <View
              key={benefit.title}
              style={[
                styles.benefitCell,
                !layout.isPhone && styles.benefitCellHalf,
                index > 0 && layout.isPhone && styles.benefitCellTop,
                !layout.isPhone && index >= 2 && styles.benefitCellTop,
                !layout.isPhone && index % 2 === 1 && styles.benefitCellLeft,
              ]}
            >
              <MaterialCommunityIcons name={benefit.icon as IconName} size={26} color={palette.green} />
              <Text style={styles.benefitTitle}>{benefit.title}</Text>
              <Text style={styles.benefitText}>{benefit.text}</Text>
            </View>
          ))}
        </View>
      </Container>
    </View>
  );
}

export function StepsSection({ layout }: { layout: LandingLayout }) {
  return (
    <View style={styles.section}>
      <Container pad={layout.pad}>
        <SectionHeading
          align={layout.isPhone ? "left" : "center"}
          title="Simple para quien solicita. Claro para quien necesita control."
          copy="El flujo se entiende rapido: pedir, ejecutar, dar seguimiento y cerrar con evidencia."
        />
        <View style={[styles.steps, !layout.isPhone && styles.stepsRow]}>
          {!layout.isPhone ? <View style={styles.stepsRule} /> : null}
          {steps.map((step) => (
            <View key={step.number} style={[styles.step, !layout.isPhone && styles.stepColumn]}>
              <View style={styles.stepNumber}>
                <Text style={styles.stepNumberText}>{step.number}</Text>
              </View>
              <View style={[styles.stepCopy, !layout.isPhone && styles.stepCopyCentered]}>
                <Text style={[styles.stepTitle, !layout.isPhone && styles.textCenter]}>{step.title}</Text>
                <Text style={[styles.stepText, !layout.isPhone && styles.textCenter]}>{step.text}</Text>
              </View>
            </View>
          ))}
        </View>
      </Container>
    </View>
  );
}

export function UseCasesSection({ layout }: { layout: LandingLayout }) {
  return (
    <View style={styles.deepSection}>
      <Container pad={layout.pad}>
        <SectionHeading
          inverse
          title="Un mismo aliado para distintas necesidades empresariales."
          copy="Desde tramites ante entidades hasta encomiendas urgentes y gestion documental, la operacion responde con el mismo nivel de control."
        />
        <View style={[styles.useCases, layout.isDesktop && styles.useCasesRow]}>
          {useCases.map((item, index) => (
            <View
              key={item.title}
              style={[styles.useCase, layout.isDesktop && styles.useCaseColumn, index > 0 && (layout.isDesktop ? styles.useCaseLeft : styles.useCaseTop)]}
            >
              <Text style={styles.useCaseTag}>{item.tag}</Text>
              <Text style={styles.useCaseTitle}>{item.title}</Text>
              <Text style={styles.useCaseText}>{item.text}</Text>
            </View>
          ))}
        </View>
        <View style={styles.zones}>
          <View style={styles.zonesLabel}>
            <MaterialCommunityIcons name="map-marker-radius-outline" size={18} color={palette.amber} />
            <Text style={styles.zonesLabelText}>Cobertura</Text>
          </View>
          <View style={styles.zoneList}>
            {zones.map((zone) => (
              <Text key={zone} style={styles.zone}>{zone}</Text>
            ))}
          </View>
        </View>
      </Container>
    </View>
  );
}

function ContactLink({ icon, label, value, url }: { icon: IconName; label: string; value: string; url: string }) {
  return (
    <Pressable
      onPress={() => openUrl(url)}
      style={({ hovered, pressed }: any) => [styles.contact, webHoverTransition, hovered && styles.contactHover, pressed && styles.pressed]}
    >
      <MaterialCommunityIcons name={icon} size={20} color={palette.amber} />
      <View>
        <Text style={styles.contactLabel}>{label}</Text>
        <Text style={styles.contactValue}>{value}</Text>
      </View>
    </Pressable>
  );
}

export function CtaSection({ layout, panelHref, onAccount }: { layout: LandingLayout; panelHref: string | null; onAccount: () => void }) {
  return (
    <View style={styles.section}>
      <Container pad={layout.pad}>
        <View style={[styles.cta, layout.isDesktop && styles.ctaDesktop]}>
          <Image source={ctaPhoto} style={styles.ctaPhoto} resizeMode="cover" accessibilityIgnoresInvertColors />
          <HeroScrim vertical={!layout.isDesktop} />
          <View style={[styles.ctaCopy, layout.isDesktop && styles.ctaCopyDesktop]}>
            <Text style={[styles.ctaTitle, layout.isPhone && styles.ctaTitlePhone]}>
              Activa una operacion corporativa mas simple, visible y confiable.
            </Text>
            <Text style={styles.ctaText}>
              Solicita encomiendas, diligencias, tramites y soporte documental desde un solo frente operativo. Nosotros
              ejecutamos en campo y tu empresa mantiene control del avance.
            </Text>
            <View style={[styles.contacts, layout.isPhone && styles.buttonColumn]}>
              <ContactLink icon="phone-outline" label="Telefono" value="316 709 1800" url={PHONE_URL} />
              <ContactLink icon="email-outline" label="Correo" value="solucionesupegui@gmail.com" url={MAIL_URL} />
            </View>
            <View style={[styles.buttonRow, layout.isPhone && styles.buttonColumn]}>
              <LandingButton variant="gold" icon="whatsapp" label="Solicitar una diligencia" onPress={() => openUrl(WHATSAPP_URL)} />
              <LandingButton variant="ghostOnDeep" label={panelHref ? "Ir al panel" : "Crear cuenta empresa"} onPress={onAccount} />
            </View>
          </View>
        </View>
      </Container>
    </View>
  );
}

export function Footer({ layout }: { layout: LandingLayout }) {
  return (
    <View style={styles.footer}>
      <Container pad={layout.pad} style={[styles.footerInner, !layout.isPhone && styles.footerRow]}>
        <View style={styles.brand}>
          <Image source={brandLogo} style={styles.footerLogo} resizeMode="contain" accessibilityIgnoresInvertColors />
          <View style={styles.footerCopyBlock}>
            <Text style={styles.footerBrand}>Soluciones Upegui</Text>
            <Text style={styles.footerText}>
              Operacion corporativa en campo para empresas con trazabilidad, cumplimiento y capacidad de respuesta.
            </Text>
          </View>
        </View>
        <Text style={styles.footerLegal}>© 2026 · Todos los derechos reservados</Text>
      </Container>
    </View>
  );
}
