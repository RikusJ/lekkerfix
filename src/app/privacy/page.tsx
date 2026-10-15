import type { Metadata } from "next";
import Link from "next/link";
import { site } from "@/lib/config";

export const metadata: Metadata = {
  title: "Privacy policy",
  description: `What ${site.name} collects when you ask for help or list your business, who sees it, and how to have it deleted.`,
};

// Linked from the footer, the sign-up and request forms and the app, and
// given to Google Play. Keep it in step with what the site and app collect.
export default function PrivacyPage() {
  const email = (
    <a href={`mailto:${site.supportEmail}`} className="font-semibold text-brand-700 hover:underline">
      {site.supportEmail}
    </a>
  );

  return (
    <article className="mx-auto max-w-3xl px-4 py-12 sm:py-16">
      <p className="text-sm font-semibold text-brand-600">Last updated October 2026</p>
      <h1 className="mt-2 text-3xl font-semibold tracking-tight sm:text-4xl">Privacy policy</h1>
      <p className="mt-4 text-lg text-ink-soft">
        {site.name} connects homeowners in {site.city} with local businesses for home services, on this website and in
        the {site.name} app. This page explains what we collect, who sees it, and how to have it deleted.
      </p>

      <div className="mt-10 space-y-10 text-ink-soft [&_h2]:text-xl [&_h2]:font-semibold [&_h2]:text-ink [&_li]:mt-1.5 [&_p]:mt-3 [&_ul]:mt-3 [&_ul]:list-disc [&_ul]:pl-5">
        <section>
          <h2>When you ask for help</h2>
          <p>You don&apos;t need an account. When you send a request we keep:</p>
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
            Your request gets a private link. Anyone with the link can see and change the request, so only share it with
            people you trust. The app keeps the links of requests made on your phone, and your name and number for
            next time, on the phone itself.
          </p>
        </section>

        <section>
          <h2>Who sees your request</h2>
          <ul>
            <li>
              Approved businesses that offer the service and travel to your area (or only the business you asked) see
              what you need, your photos, when, your suburb, how far away it is and your first name.
            </li>
            <li>
              Only the business whose quote you accept gets your full name, number, street address, access notes and
              exact location, so they can come to you.
            </li>
            <li>The {site.name} team can see requests and quotes to run the service and help when something goes wrong.</li>
          </ul>
        </section>

        <section>
          <h2>When you list your business</h2>
          <p>
            We keep your login email and password (stored scrambled, never readable), your business name, contact name,
            phone number, the details on your profile, your services and prices, where you work from and how far you
            travel, and the quotes you send. We also note which checks we&apos;ve confirmed (ID, background, licence,
            insurance).
          </p>
          <p>
            Once we approve your business, your profile, services, prices, areas and confirmed checks are public. Your
            phone number is shared with a customer once they book you. Your login email isn&apos;t shown to anyone.
          </p>
        </section>

        <section>
          <h2>Services we use</h2>
          <ul>
            <li>Supabase stores our database and handles business logins.</li>
            <li>Our hosting provider runs this website and the app&apos;s connection to it.</li>
            <li>
              Photon (by komoot, using OpenStreetMap) suggests addresses: what you type in a &quot;Where?&quot; box is
              sent to it.
            </li>
          </ul>
          <p>
            We don&apos;t sell your details or use them for advertising. The website only uses cookies to keep businesses
            logged in.
          </p>
        </section>

        <section>
          <h2>How long we keep it</h2>
          <p>
            We keep requests, photos and quotes while {site.name} needs them to run the service and handle questions
            about a job, and delete them sooner when you ask. A business that deletes its account loses its login,
            profile, services and quotes straight away. Customers keep the requests they made.
          </p>
        </section>

        <section>
          <h2>Your choices</h2>
          <ul>
            <li>
              Businesses can change their details on their profile, and delete their account in the app or at{" "}
              <Link href="/account/delete" className="font-semibold text-brand-700 hover:underline">
                /account/delete
              </Link>
              .
            </li>
            <li>
              Customers can cancel a request from its page. To see, correct or delete what we hold about you, email {email}{" "}
              with your request&apos;s link.
            </li>
            <li>
              Under South Africa&apos;s Protection of Personal Information Act (POPIA) you can ask what we hold about you,
              have it corrected or deleted, and object to how we use it. If you&apos;re unhappy with our answer, you can
              complain to the Information Regulator.
            </li>
          </ul>
        </section>

        <section>
          <h2>Contact us</h2>
          <p>Questions about your details or this policy: {email}. If this policy changes, we&apos;ll update this page and its date.</p>
        </section>
      </div>
    </article>
  );
}
