import type { ReactNode } from "react";
import { useEffect, useRef } from "react";
import { Platform, Pressable, Text, View } from "react-native";
import MaterialCommunityIcons from "@expo/vector-icons/MaterialCommunityIcons";
import { gsap } from "gsap";
import { palette, webHoverTransition } from "./tokens";
import { styles } from "./styles";

export function Reveal({
  children,
  style,
  delay = 0,
  disabled,
}: {
  children: ReactNode;
  style?: any;
  delay?: number;
  disabled?: boolean;
}) {
  const ref = useRef<any>(null);
  const shown = useRef(false);

  useEffect(() => {
    if (disabled || Platform.OS !== "web" || typeof window === "undefined") {
      return;
    }

    const node = ref.current as HTMLElement | null;
    if (!node) return;

    gsap.set(node, { autoAlpha: 0, y: 30 });

    const show = () => {
      if (shown.current) return;
      shown.current = true;
      gsap.to(node, {
        autoAlpha: 1,
        y: 0,
        duration: 0.78,
        delay,
        ease: "power3.out",
      });
    };

    const observer = new window.IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            show();
            observer.disconnect();
          }
        });
      },
      { threshold: 0.14, rootMargin: "0px 0px -10% 0px" },
    );

    observer.observe(node);
    if (node.getBoundingClientRect().top < window.innerHeight * 0.92) {
      show();
      observer.disconnect();
    }

    return () => observer.disconnect();
  }, [delay, disabled]);

  return (
    <View ref={ref} style={style}>
      {children}
    </View>
  );
}

export function SectionHeader({
  eyebrow,
  title,
  copy,
  center,
  inverse,
}: {
  eyebrow: string;
  title: string;
  copy?: string;
  center?: boolean;
  inverse?: boolean;
}) {
  return (
    <View style={[styles.sectionHeader, center && styles.sectionHeaderCenter]}>
      <Text style={[styles.sectionEyebrow, inverse && styles.sectionEyebrowInverse]}>{eyebrow}</Text>
      <Text style={[styles.sectionTitle, center && styles.sectionTitleCenter, inverse && styles.sectionTitleInverse]}>
        {title}
      </Text>
      {copy ? (
        <Text style={[styles.sectionCopy, center && styles.sectionCopyCenter, inverse && styles.sectionCopyInverse]}>
          {copy}
        </Text>
      ) : null}
    </View>
  );
}

export function ServiceCard({
  title,
  description,
  bullets,
  icon,
  featured,
}: {
  title: string;
  description: string;
  bullets: readonly string[];
  icon: keyof typeof MaterialCommunityIcons.glyphMap;
  featured?: boolean;
}) {
  return (
    <Pressable
      style={({ hovered, pressed }: any) => [
        styles.serviceCard,
        featured && styles.serviceCardFeatured,
        webHoverTransition,
        hovered && styles.cardHover,
        hovered && featured && styles.cardHoverFeatured,
        pressed && styles.cardPressed,
      ]}
    >
      <View style={[styles.serviceIconWrap, featured && styles.serviceIconWrapFeatured]}>
        <MaterialCommunityIcons name={icon} size={22} color={featured ? palette.white : palette.navy} />
      </View>
      <Text style={[styles.serviceTitle, featured && styles.serviceTitleFeatured]}>{title}</Text>
      <Text style={[styles.serviceDescription, featured && styles.serviceDescriptionFeatured]}>{description}</Text>
      <View style={styles.serviceBulletList}>
        {bullets.map((bullet) => (
          <View key={bullet} style={styles.serviceBulletRow}>
            <View style={[styles.serviceBulletDot, featured && styles.serviceBulletDotFeatured]} />
            <Text style={[styles.serviceBulletText, featured && styles.serviceBulletTextFeatured]}>{bullet}</Text>
          </View>
        ))}
      </View>
    </Pressable>
  );
}

export function BenefitCard({
  title,
  text,
  icon,
}: {
  title: string;
  text: string;
  icon: keyof typeof MaterialCommunityIcons.glyphMap;
}) {
  return (
    <Pressable
      style={({ hovered, pressed }: any) => [
        styles.benefitCard,
        webHoverTransition,
        hovered && styles.cardHover,
        pressed && styles.cardPressed,
      ]}
    >
      <View style={styles.benefitIconWrap}>
        <MaterialCommunityIcons name={icon} size={20} color={palette.white} />
      </View>
      <Text style={styles.benefitTitle}>{title}</Text>
      <Text style={styles.benefitText}>{text}</Text>
    </Pressable>
  );
}

export function StepCard({ number, title, text }: { number: string; title: string; text: string }) {
  return (
    <Pressable
      style={({ hovered, pressed }: any) => [
        styles.stepCard,
        webHoverTransition,
        hovered && styles.cardHover,
        pressed && styles.cardPressed,
      ]}
    >
      <View style={styles.stepNumberWrap}>
        <Text style={styles.stepNumber}>{number}</Text>
      </View>
      <View style={{ flex: 1 }}>
        <Text style={styles.stepTitle}>{title}</Text>
        <Text style={styles.stepText}>{text}</Text>
      </View>
    </Pressable>
  );
}

export function UseCaseCard({ title, text, tag, dark }: { title: string; text: string; tag: string; dark?: boolean }) {
  return (
    <Pressable
      style={({ hovered, pressed }: any) => [
        styles.testimonialCard,
        dark && styles.testimonialCardDark,
        webHoverTransition,
        hovered && styles.cardHover,
        hovered && dark && styles.cardHoverDark,
        pressed && styles.cardPressed,
      ]}
    >
      <Text style={[styles.useCaseTag, dark && styles.useCaseTagDark]}>{tag}</Text>
      <Text style={[styles.useCaseTitle, dark && styles.useCaseTitleDark]}>{title}</Text>
      <Text style={[styles.useCaseText, dark && styles.useCaseTextDark]}>{text}</Text>
      <View style={styles.testimonialMeta}>
        <Text style={[styles.testimonialRole, dark && styles.testimonialRoleDark]}>Disenado para equipos que necesitan respuesta, control y cumplimiento.</Text>
      </View>
    </Pressable>
  );
}