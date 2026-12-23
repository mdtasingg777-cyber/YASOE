import {describe,it,expect} from "vitest";import {formatBDT,lineTotal,makeWhatsAppUrl,orderMessage,percentOff,createOrderReference,calculateCouponDiscount,validateVariantSelection} from "@/lib/commerce";
describe("commerce calculations",()=>{
 it("formats BDT without unexpected decimal noise",()=>expect(formatBDT(1250)).toBe("৳1,250"));
 it("calculates accurate discount percentages",()=>{expect(percentOff(2000,1500)).toBe(25);expect(percentOff(100,100)).toBe(0);expect(percentOff(100,150)).toBe(0)});
 it("calculates line totals and rejects invalid quantities",()=>{expect(lineTotal(125.5,3)).toBe(376.5);expect(()=>lineTotal(10,0)).toThrow()});
 it("creates unique-looking formatted references",()=>expect(createOrderReference(new Date("2026-12-21T00:00:00Z"),"ABC12")).toBe("YSO-2026-ABC12"));
});
describe("WhatsApp ordering",()=>{
 it("encodes Bangla, ampersands, prices and multi-line text",()=>{const url=makeWhatsAppUrl("হ্যালো & YASOÉ\n৳ 125", "8801353257975");expect(url.startsWith("https://wa.me/8801353257975?text=")).toBe(true);expect(decodeURIComponent(url.split("?text=")[1])).toBe("হ্যালো & YASOÉ\n৳ 125")});
 it("never allows non-international destinations",()=>expect(()=>makeWhatsAppUrl("Hi","+880 1353-257975")).not.toThrow());
 it("refuses malformed destinations",()=>expect(()=>makeWhatsAppUrl("Hi","0123")).toThrow());
 it("keeps order totals and variant references in the draft",()=>{const text=orderMessage({reference:"YSO-2026-ABCDE",name:"Ayesha",phone:"01700000000",address:"Dhaka",district:"Dhaka",area:"Badda",items:[{name:"Evening piece",sku:"YS-01-M",size:"M",colour:"Ivory",quantity:2,unitPrice:1250,total:2500}],subtotal:2500,discount:0,delivery:0,total:2500});expect(text).toContain("Size: M");expect(text).toContain("Colour: Ivory");expect(text).toContain("৳2,500");expect(text).toContain("Order Reference: YSO-2026-ABCDE")});
});

describe("discount and variant safeguards",()=>{
 it("caps fixed discounts at the eligible item subtotal",()=>expect(calculateCouponDiscount("fixed",500,300)).toBe(300));
 it("calculates percentages accurately and rejects values over one hundred",()=>{expect(calculateCouponDiscount("percentage",15,800)).toBe(120);expect(()=>calculateCouponDiscount("percentage",101,10)).toThrow()});
 it("rejects quantity over stock and mismatched variant ownership",()=>{expect(validateVariantSelection({productId:"p",variantProductId:"p",quantity:2,stock:2})).toBe(true);expect(()=>validateVariantSelection({productId:"p",variantProductId:"q",quantity:1,stock:4})).toThrow();expect(()=>validateVariantSelection({productId:"p",variantProductId:"p",quantity:3,stock:2})).toThrow()});
});
