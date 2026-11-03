import type { Metadata } from "next";
import Link from "next/link";
import { site } from "@/lib/config";
import { PageContainer } from "@/components/ui";

export const metadata: Metadata = {
  title: "Privacy policy",
  description: `What ${site.name} collects when you ask for help, create an account or list your business, who sees it, and how to have it deleted.`,
};

const sections = [
  { id: "asking", title: "When you ask for help" },
  { id: "who-sees", title: "Who sees your request" },
  { id: "customer-account", title: "If you create a customer account" },
  { id: "business", title: "When you list your business" },
  { id: "services", title: "Services we use" },
  { id: "keeping", title: "How long we keep it" },
  { id: "choices", title: "Your choices" },
  { id: "contact", title: "Contact us" },
] as const;

type SectionId = (typeof sections)[number]["id"];

function Part({ id, children }: { id: SectionId; children: React.ReactNode }) {
  const title = sections.find((s) => s.id === id)?.title;
  return (
    <section id={id} aria-labelledby={`${id}-title`} className="scroll-mt-28">
      <h2 id={`${id}-title`} className="text-[1.625rem] font-extrabold leading-tight md:text-[1.875rem]">
        {title}
      </h2>
      {children}
    </section>
  );
}

// Linked from the footer, the sign-up and request forms and the app, and
// given to Google Play. Keep it in step with what the site and app collect.
export default function PrivacyPage() {
  const email = (
    <a href={`mailto:${site.supportEmail}`} className="link">
      {site.supportEmail}
    </a>
  );

  return (
    <PageContainer width="text" className="pb-16 pt-8 md:pb-24 md:pt-14">
      <article>
        <p className="text-body-sm font-bold text-brand-700">Last updated October 2026</p>
        <h1 className="heading-1 mt-2">Privacy policy</h1>
        <p className="lead mt-4 text-ink-soft">
          {site.name} connects homeowners in {site.launchAreas} with local businesses for home services, on this website and in
          the {site.name} app. This page explains what we collect, who sees it, and how to have it deleted.
        </p>

        <nav aria-labelledby="contents-title" className="mt-8 rounded-card bg-sand p-5 sm:p-6">
          <h2 id="contents-title" className="text-lg font-bold">
            On this page
          </h2>
          <ol className="mt-2 grid gap-x-6 sm:grid-cols-2">
            {sections.map((s) => (
              <li key={s.id}>
                <a href={`#${s.id}`} className="link inline-flex min-h-11 items-center">
                  {s.title}
                </a>
              </li>
            ))}
          </ol>
        </nav>

        {/* Running text at 18px, kept to about 68 characters a line. */}
        <div className="mt-12 space-y-12 [&_li]:mt-2 [&_p]:mt-4 [&_ul]:mt-4 [&_ul]:list-disc [&_ul]:space-y-1 [&_ul]:pl-6 [&_ul]:marker:text-ink-soft">
          <Part id="asking">
            <p>
              You don&apos;t need an account. If you have one, your request is also saved to it. When you send a request
              we keep:
            </p>
            <ul>
              <li>the service you need, what you wrote and any photos you added</li>
              <li>when you need it</li>
              <li>
                your suburb or area. If you choose &quot;Use my current location&quot;, we keep your phone&apos;s or
                browser&apos;s location with it
              </li>
              <li>your street address and any access notes, such as a gate code</li>
              <li>your name and mobile number</li>
            </ul>
            <p>
              Your request gets a private link. Anyone with the link can see and change the request, so only share it
              with people you trust. The app keeps the links of requests made on your phone, and your name and number
              for next time, on the phone itself.
            </p>
          </Part>

          <Part id="who-sees">
            <ul>
              <li>
                Approved businesses that offer the service and travel to your area (or only the business you asked) see
                what you need, your photos, when, your suburb, how far away it is and your first name.
              </li>
              <li>
                Only the business you choose gets your full name, number, street address, access notes and
                exact location, so they can come to you.
              </li>
              <li>The {site.name} team can see requests, messages and complaints to run the service and help when something goes wrong.</li>
            </ul>
          </Part>

          <Part id="customer-account">
            <p>An account is optional. If you create one:</p>
            <ul>
              <li>
                We keep your login email and password (stored scrambled, never readable), your name and your mobile
                number.
              </li>
              <li>
                We also keep the area and street address you save. If your number, area or street address is empty, we
                fill it in from your first request.
              </li>
              <li>
                Your requests are linked to your account, so you can see them on any device. On the website you can also
                save a request you sent without an account, from its page.
              </li>
              <li>In the app, requests made on your phone are saved to your account when you sign up or log in.</li>
              <li>Only you and the {site.name} team see your account details.</li>
              <li>
                Businesses see your requests exactly as they see anyone&apos;s: your full details only once you send
                them a request.
              </li>
            </ul>
          </Part>

          <Part id="business">
            <p>
              We keep your login email and password (stored scrambled, never readable), your business name, contact
              name, phone number, the details on your profile, your services and prices, where you work from and how far
              you travel, your photos, and the messages you send. We also note which checks we&apos;ve confirmed (ID, background,
              licence, insurance).
            </p>
            <p>
              Once we approve your business, your profile, services, prices, areas and confirmed checks are public. Your
              phone number is shared with a customer once they send you a request. Your login email isn&apos;t shown to anyone.
            </p>
          </Part>

          <Part id="services">
            <ul>
              <li>Supabase stores our database and handles logins.</li>
              <li>Our hosting provider runs this website and the app&apos;s connection to it.</li>
              <li>
                Photon (by komoot, using OpenStreetMap) suggests addresses: what you type in a suburb or address box is
                sent to it.
              </li>
            </ul>
            <p>
              We don&apos;t sell your details or use them for advertising. The website only uses cookies to keep you
              logged in.
            </p>
          </Part>

          <Part id="keeping">
            <p>
              We keep requests, photos, messages and reviews while {site.name} needs them to run the service and handle questions
              about a job, and delete them sooner when you ask.
            </p>
            <p>
              A customer who deletes their account loses their login and saved details straight away. Their open
              requests that aren&apos;t booked yet are cancelled, so businesses stop quoting on them. All their requests
              stay, like requests sent without an account, and still open with their links until they ask us to delete
              them.
            </p>
            <p>
              A business that deletes its account loses its login, profile, services and photos straight away. Customers
              keep the requests they made.
            </p>
          </Part>

          <Part id="choices">
            <ul>
              <li>
                Customers with an account can change their details at{" "}
                <Link href="/account" className="link">
                  /account
                </Link>{" "}
                and delete their account at{" "}
                <Link href="/account/delete" className="link">
                  /account/delete
                </Link>{" "}
                or in the app.
              </li>
              <li>
                Businesses can change their details on their profile, and delete their account in the app or at{" "}
                <Link href="/account/delete" className="link">
                  /account/delete
                </Link>
                .
              </li>
              <li>
                Customers can cancel a request from its page. To see, correct or delete what we hold about you, email{" "}
                {email} with your request&apos;s link.
              </li>
              <li>
                Under South Africa&apos;s Protection of Personal Information Act (POPIA) you can ask what we hold about
                you, have it corrected or deleted, and object to how we use it. If you&apos;re unhappy with our answer,
                you can complain to the Information Regulator.
              </li>
            </ul>
          </Part>

          <Part id="contact">
            <p>
              Questions about your details or this policy: {email}. If this policy changes, we&apos;ll update this page
              and its date.
            </p>
          </Part>
        </div>
      </article>
    </PageContainer>
  );
}
