import { withAuth } from "utils/auth";
import { computeConfigHash } from "utils/config/hash";

async function handler(req, res) {
  res.send({
    hash: computeConfigHash(),
  });
}

export default withAuth(handler);
