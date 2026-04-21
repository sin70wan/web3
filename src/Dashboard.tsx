import { useState, useEffect } from "react";
import { ethers } from "ethers";

export default function Dashboard({ contract }: { contract: ethers.Contract }) {
  const [proposals, setProposals] = useState<any[]>([]);
  const [to, setTo] = useState("");
  const [amount, setAmount] = useState("");
  const [description, setDescription] = useState("");
  const [owners, setOwners] = useState<string[]>([]);
  const [submitting, setSubmitting] = useState(false);
  const [loadingTx, setLoadingTx] = useState<number | null>(null);
  const [requiredApprovals, setRequiredApprovals] = useState<number>(2);

  const loadProposals = async () => {
    try {
      const count = await contract.getProposalCount();
      const list = [];

      for (let i = 0; i < Number(count); i++) {
        const proposal = await contract.getProposal(i);
        list.push({
          to: proposal[0],
          amount: proposal[1],
          data: proposal[2],
          description: proposal[3],
          approvalCount: proposal[4],
          executed: proposal[5],
          cancelled: proposal[6],
          createdAt: proposal[7],
          proposer: proposal[8],
          index: i,
        });
      }

      setProposals(list);
    } catch (err) {
      console.error("Load proposals failed:", err);
    }
  };

  useEffect(() => {
    if (!contract) return;

    let mounted = true;

    const loadAll = async () => {
      try {
        const proposalCount = await contract.getProposalCount();
        const proposalList = [];
        
        for (let i = 0; i < Number(proposalCount); i++) {
          const p = await contract.getProposal(i);
          proposalList.push({
            to: p[0],
            amount: p[1],
            data: p[2],
            description: p[3],
            approvalCount: p[4],
            executed: p[5],
            cancelled: p[6],
            createdAt: p[7],
            proposer: p[8],
            index: i,
          });
        }

        const ownerList = await contract.getOwners();
        const required = await contract.requiredApprovals();

        if (mounted) {
          setProposals(proposalList);
          setOwners(ownerList);
          setRequiredApprovals(Number(required));
        }
      } catch (err) {
        console.error("Load failed:", err);
      }
    };

    loadAll();

    contract.on("ProposalCreated", () => loadAll());
    contract.on("Approved", () => loadAll());
    contract.on("Executed", () => loadAll());
    contract.on("Revoked", () => loadAll());
    contract.on("Cancelled", () => loadAll());

    return () => {
      mounted = false;
      contract.removeAllListeners();
    };
  }, [contract]);

  const submitProposal = async () => {
    try {
      if (!to || !amount) {
        alert("Fill all fields");
        return;
      }

      // Validate recipient address
      if (!ethers.isAddress(to)) {
        alert("Please enter a valid recipient address");
        return;
      }

      setSubmitting(true);

      console.log("Submitting proposal to:", to);
      console.log("Amount:", amount);
      console.log("Description:", description);

      const tx = await contract.propose(
        to,
        ethers.parseEther(amount),
        "0x",
        description || "No description"
      );

      console.log("Transaction sent:", tx.hash);
      await tx.wait();

      setTo("");
      setAmount("");
      setDescription("");

      await loadProposals();

      alert("Proposal submitted!");

    } catch (err: any) {
      console.error("Submit error:", err);
      alert(err?.reason || err?.message || "Submit failed");
    } finally {
      setSubmitting(false);
    }
  };

  const approveProposal = async (id: number) => {
    try {
      setLoadingTx(id);
      const tx = await contract.approve(id);
      await tx.wait();
      await loadProposals();
      alert("Approved!");
    } catch (err: any) {
      console.error("Approve error:", err);
      alert(err?.reason || err?.message || "Approve failed");
    } finally {
      setLoadingTx(null);
    }
  };

  const executeProposal = async (id: number) => {
    try {
      setLoadingTx(id);
      const tx = await contract.execute(id);
      await tx.wait();
      await loadProposals();
      alert("Executed!");
    } catch (err: any) {
      console.error("Execute error:", err);
      alert(err?.reason || err?.message || "Execute failed");
    } finally {
      setLoadingTx(null);
    }
  };

  const revokeApproval = async (id: number) => {
    try {
      setLoadingTx(id);
      const tx = await contract.revoke(id);
      await tx.wait();
      await loadProposals();
      alert("Revoked!");
    } catch (err: any) {
      console.error("Revoke error:", err);
      alert(err?.reason || err?.message || "Revoke failed");
    } finally {
      setLoadingTx(null);
    }
  };

  return (
    <div className="space-y-10 max-w-4xl mx-auto pb-20">
      {/* Authorized Owners Section */}
      <div className="animate-in fade-in slide-in-from-top-4 duration-500">
        <h2 className="text-sm font-bold uppercase tracking-widest mb-3 text-gray-500 px-1">
          Authorized Owners
        </h2>
        <div className="bg-gray-900/50 backdrop-blur-sm p-4 rounded-2xl border border-gray-800 shadow-inner">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
            {owners.map((o, i) => (
              <div key={i} className="flex items-center gap-3 bg-black/40 p-2 rounded-lg border border-gray-800/50">
                <span className="flex-shrink-0 w-5 h-5 flex items-center justify-center rounded-full bg-blue-500/10 text-blue-500 text-[10px] font-bold border border-blue-500/20">
                  {i + 1}
                </span>
                <p className="text-xs font-mono text-gray-400 truncate">
                  {o}
                </p>
              </div>
            ))}
          </div>
          <div className="mt-3 text-xs text-gray-500 text-center">
            Required Approvals: {requiredApprovals} of {owners.length}
          </div>
        </div>
      </div>

      {/* Propose Transaction Section */}
      <div className="animate-in fade-in slide-in-from-top-6 duration-700">
        <h2 className="text-sm font-bold uppercase tracking-widest mb-3 text-gray-500 px-1">
          Propose Transaction
        </h2>
        <div className="bg-gray-900 p-6 rounded-3xl border border-gray-800 shadow-2xl space-y-4 ring-1 ring-white/5">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <label className="text-[10px] font-bold text-gray-600 uppercase ml-1">Recipient</label>
              <input
                className="w-full p-3 rounded-xl bg-gray-800/50 border border-gray-700 outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent transition-all text-sm font-mono text-white placeholder:text-gray-600"
                placeholder="0x..."
                value={to}
                onChange={(e) => setTo(e.target.value)}
              />
            </div>
            <div className="space-y-1.5">
              <label className="text-[10px] font-bold text-gray-600 uppercase ml-1">Amount (ETH)</label>
              <input
                className="w-full p-3 rounded-xl bg-gray-800/50 border border-gray-700 outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent transition-all text-sm font-mono text-white placeholder:text-gray-600"
                placeholder="0"
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
              />
            </div>
          </div>
          <div className="space-y-1.5">
            <label className="text-[10px] font-bold text-gray-600 uppercase ml-1">Description (optional)</label>
            <input
              className="w-full p-3 rounded-xl bg-gray-800/50 border border-gray-700 outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent transition-all text-sm text-white placeholder:text-gray-600"
              placeholder="What is this transaction for?"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
            />
          </div>
          <button
            onClick={submitProposal}
            disabled={submitting}
            className={`w-full md:w-auto px-8 py-3 rounded-xl font-bold transition-all duration-300 flex items-center justify-center gap-2 shadow-lg active:scale-95
              ${submitting
                ? "bg-gray-700 text-gray-300 cursor-not-allowed shadow-none"
                : "bg-green-500 text-black hover:bg-green-400 shadow-green-500/20 hover:shadow-green-500/40"
              }`}
          >
            {submitting ? (
              <>
                <span className="animate-spin h-4 w-4 border-2 border-gray-300 border-t-transparent rounded-full"></span>
                Submitting...
              </>
            ) : (
              "Submit Proposal"
            )}
          </button>
        </div>
      </div>

      {/* Proposal Queue Section */}
      <div className="animate-in fade-in slide-in-from-top-8 duration-1000">
        <div className="flex items-center justify-between mb-4 px-1">
          <h2 className="text-sm font-bold uppercase tracking-widest text-gray-500">
            Proposal Queue
          </h2>
          <span className="text-[10px] font-mono bg-gray-800 px-2 py-0.5 rounded text-gray-400">
            Total: {proposals.length}
          </span>
        </div>
        <div className="space-y-4">
          {proposals.length === 0 ? (
            <div className="text-center py-20 bg-gray-900/20 border border-dashed border-gray-800 rounded-3xl">
              <p className="text-gray-600 text-sm italic">No proposals found</p>
            </div>
          ) : (
            proposals.slice().reverse().map((proposal) => (
              <div key={proposal.index} className="group relative bg-gray-900 p-6 rounded-3xl border border-gray-800 hover:border-gray-600 transition-all duration-300">
                <div className="flex justify-between items-start mb-6">
                  <div>
                    <p className="text-[10px] font-black text-blue-500 uppercase tracking-tighter mb-1">Proposal #{proposal.index}</p>
                    {proposal.description && proposal.description !== "No description" && (
                      <p className="text-xs text-gray-400 italic mt-1">"{proposal.description}"</p>
                    )}
                    <div className="flex items-baseline gap-2 mt-2">
                      <span className="text-2xl font-mono font-bold text-white leading-none">
                        {ethers.formatEther(proposal.amount)}
                      </span>
                      <span className="text-[10px] font-bold text-gray-600">ETH</span>
                    </div>
                  </div>
                  <div className="flex items-center gap-1.5 px-3 py-1 rounded-full text-[10px] font-bold border bg-yellow-500/5 text-yellow-500 border-yellow-500/20">
                    <div className="w-1.5 h-1.5 rounded-full animate-pulse bg-yellow-500"></div>
                    {proposal.executed ? "EXECUTED" : proposal.cancelled ? "CANCELLED" : "PENDING"}
                  </div>
                </div>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-6 mb-6">
                  <div className="space-y-1">
                    <span className="text-[10px] font-bold text-gray-600 uppercase tracking-widest">Destination</span>
                    <p className="text-xs font-mono text-gray-300 break-all bg-black/30 p-2 rounded-lg border border-gray-800/50">
                      {proposal.to}
                    </p>
                  </div>
                  <div className="space-y-1">
                    <span className="text-[10px] font-bold text-gray-600 uppercase tracking-widest">Approvals</span>
                    <div className="flex items-center gap-3">
                      <p className="text-lg font-bold text-white leading-none">{proposal.approvalCount.toString()}</p>
                      <div className="flex-1 h-1 bg-gray-800 rounded-full overflow-hidden">
                        <div className="h-full rounded-full transition-all duration-1000 bg-blue-500" style={{ width: `${Math.min((Number(proposal.approvalCount) / requiredApprovals) * 100, 100)}%` }}></div>
                      </div>
                      <p className="text-xs text-gray-500">/{requiredApprovals}</p>
                    </div>
                  </div>
                </div>
                <div className="flex flex-wrap gap-2 pt-4 border-t border-gray-800/50">
                  <button
                    disabled={proposal.executed || proposal.cancelled || loadingTx === proposal.index}
                    className="flex-1 md:flex-none bg-blue-500 text-black font-black text-[10px] uppercase px-6 py-2.5 rounded-xl hover:brightness-110 active:scale-95 disabled:opacity-20 disabled:grayscale transition-all"
                    onClick={() => approveProposal(proposal.index)}
                  >
                    {loadingTx === proposal.index ? "Approving..." : "Approve"}
                  </button>
                  <button
                    disabled={proposal.executed || proposal.cancelled || proposal.approvalCount < requiredApprovals || loadingTx === proposal.index}
                    className="flex-1 md:flex-none bg-white text-black font-black text-[10px] uppercase px-6 py-2.5 rounded-xl hover:bg-gray-200 active:scale-95 disabled:opacity-10 disabled:grayscale transition-all"
                    onClick={() => executeProposal(proposal.index)}
                  >
                    {loadingTx === proposal.index ? "Executing..." : "Execute"}
                  </button>
                  <button
                    disabled={proposal.executed || proposal.cancelled || loadingTx === proposal.index}
                    className="flex-1 md:flex-none bg-red-500/10 text-red-500 border border-red-500/20 font-black text-[10px] uppercase px-6 py-2.5 rounded-xl hover:bg-red-500 hover:text-white active:scale-95 disabled:opacity-10 transition-all"
                    onClick={() => revokeApproval(proposal.index)}
                  >
                    {loadingTx === proposal.index ? "Revoking..." : "Revoke"}
                  </button>
                </div>
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
}