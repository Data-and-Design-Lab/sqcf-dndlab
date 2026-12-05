"use client";

import Image from "next/image";
import Link from "next/link";
import React, { useState } from "react";
import { MdOutlineArrowForwardIos } from "react-icons/md";
import Navbar from "@/components/navbar";

// Text: SQCF-ArtGallery/About the Foundation/Tahera-Khanam text.docx (from the foundation).
const BIOGRAPHY = [
  "তাহেরা খানমের জন্ম ফরিদপুরে, ১৯৩৬ সালে। পৈত্রিক নিবাস বরিশালে। বরিশালে অবশ্য তার শৈশব অতিবাহিত হয়নি। পিতার চাকরিসূত্রে কিছুটা সময় কেটেছে কলকাতায়, তারপর ঢাকায়। স্কুলশিক্ষা সমাপনের পর আর্টস্কুলে ভর্তি হন ১৯৫৪ সালে। এটি ছিল ঢাকা আর্ট স্কুলের প্রথম মেয়েদের ব্যাচ। এই ব্যাচে ভর্তি হয়েছিলেন পাঁচজন মেয়ে। তখন মেয়েদের শিল্পচর্চার পথ খুব সহজ ও মসৃণ না হলেও বড় ভাইয়ের উৎসাহে এবং পিতার আগ্রহে আর্টস্কুলে ভর্তি হলেন তাহেরা খানম। কৈশোর-উত্তীর্ণ বয়সেই তিনি পারিবারিক উৎসাহে সেতারও শিখেছিলেন। আর্ট স্কুলে ছবি আঁকার পাঠ নিয়েছিলেন শিল্পাচার্য জয়নুল আবেদিন, কামরুল হাসান, সফিউদ্দীন আহমেদ, খাজা শফিক আহমেদ, হাবিবুর রহমান, মোহাম্মদ কিবরিয়া, আমিনুল ইসলাম প্রমুখের কাছ থেকে।",
  "তখনকার দিনে ছেলেমেয়েরা দলবেঁধে স্কেচ করতে যেতেন বুড়িগঙ্গায়, রমনার রেসকোর্স ময়দানে, জনবিরল মতিঝিলে, বুড়ো শিবের মন্দিরের পাদদেশে, আজকে যেখানে টিএসসি। সতীর্থ হিসেবে পেয়েছিলেন শিল্পী নিতুন কুন্ডুকে। প্রথাগত শিক্ষায় আর্টস্কুলে নিজেকে তৈরি করার ফাঁকে নিজের একটি স্বতন্ত্র শৈলী গড়নের চেষ্টা তাঁর ছিল। প্রকৃতির নানা অনুষঙ্গ, ফুল, বৃক্ষ, পর্বত, পাখি যেমন তাঁর চিত্রপটে এসেছে, তেমনি মাছ, জল, নৌকা, আকাশ ইত্যাদি নানা বিষয়কেও তিনি মোটা রেখা এবং সরল আকারে চিত্রিত করেছেন।",
  "২০০৩ ও ২০১৫ সালে তাঁর দুটো একক প্রদর্শনী অনুষ্ঠিত হয়। এছাড়া দেশে ও বিদেশে একাধিক যৌথ প্রদর্শনী, কর্মশালা ও আর্ট ক্যাম্পে অংশ নিয়েছেন তিনি। প্রখ্যাত শিল্পী কাইয়ুম চৌধুরীর সহধর্মিণী তিনি। ২০২১ সালের ১ নভেম্বর প্রয়াত হন শিল্পী তাহেরা খানম। তাঁর সংগ্রহ আছে জাপান, আমেরিকা, কোরিয়া এবং বাংলাদেশ এর সংগ্রাহকদের কাছে।",
];

export default function Tahera() {
  const [isMenuOpen, setIsMenuOpen] = useState(false);

  return (
    <main className="bg-[#000000] text-white min-h-[100dvh] w-full">
      <Navbar isMenuOpen={isMenuOpen} setIsMenuOpen={setIsMenuOpen} />

      {!isMenuOpen && (
        <div className="flex flex-col items-center pt-16 pb-12 mt-20 lg:px-24 px-8 anim-appear-5">
          <div className="grid lg:grid-cols-[22em_1fr] grid-cols-1 gap-10 max-w-[80em] w-full">
            <div className="relative w-full lg:h-[30em] h-[26em]">
              <Image src="/images/tahera.jpg" alt="Tahera Khanam" fill className="object-cover" style={{ objectPosition: "0% 20%" }} />
            </div>

            <div>
              <h1 className="lg:text-7xl text-5xl font-bold bangla-font">তাহেরা খানম</h1>
              <p className="lg:text-2xl text-xl mt-3 custom-font">Tahera Khanam (1936 – 2021)</p>
              <p className="bangla-font text-lg mt-2 text-zinc-400">প্রতিষ্ঠাতা ও সভাপতি, শিল্পী কাইয়ুম চৌধুরী ফাউণ্ডেশন</p>

              <div className="bangla-font text-justify lg:text-xl text-lg lg:leading-10 leading-8 text-zinc-300 mt-8">
                {BIOGRAPHY.map((p, i) => (
                  <p key={i} className="mb-6">{p}</p>
                ))}
              </div>

              <div className="flex flex-wrap gap-4 mt-4">
                <Link
                  href={`/main/contents?category=${encodeURIComponent("Tahera Khanam's Paintings")}`}
                  className="bg-black p-2 px-6 flex items-center border-2 border-white text-zinc-400 hover:text-white"
                >
                  <MdOutlineArrowForwardIos className="text-2xl mr-2" />
                  <span className="bangla-font text-base">তাঁর আঁকা ছবি দেখুন</span>
                </Link>
                <Link
                  href="/main/about"
                  className="bg-black p-2 px-6 flex items-center border-2 border-zinc-700 text-zinc-500 hover:text-white"
                >
                  <span className="text-base">Back to About</span>
                </Link>
              </div>
            </div>
          </div>
        </div>
      )}
    </main>
  );
}
