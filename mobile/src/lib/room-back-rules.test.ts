import { roomBackOf } from "./room-back-rules";

describe('the home row "has room for your membership again"', () => {
  const row = { membershipId: "m1", said: [{ bold: "Maya Chen" }, " has room for your membership again"], resume: "Resume", away: "Put this notice away" };

  it("is read as the server sends it", () => {
    expect(roomBackOf([row])).toEqual([row]);
  });

  it("is nothing from a server before it, and a row that cannot be read is left out", () => {
    expect(roomBackOf(undefined)).toEqual([]);
    expect(roomBackOf("rows")).toEqual([]);
    expect(roomBackOf([row, { ...row, membershipId: "" }, { ...row, said: [] }, { ...row, said: [{ time: "2027-01-01" }] }, { ...row, resume: 3 }, null])).toEqual([row]);
  });
});
