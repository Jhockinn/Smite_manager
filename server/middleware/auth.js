export function isLoggedIn(req, res, next) {
    const isLoggedIn = req.session.user;

    if(isLoggedIn) {
        return next();
    }
    
    if(!isLoggedIn){
        return res.status(401).send({ error: "You are not logged in" });
    }

}