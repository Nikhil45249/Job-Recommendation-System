function adminMiddleware(req,res,next){

    // Check whether the user is authenticated
    if(req.user==null){
        return res.status(401).json({
            message:"Authentication required . please log in"
        });
    }


    // Check whether the logged-in user is an admin
    if(req.user.role !=="admin"){
        return res.status(403).json({
            message:"Acess denied.admin priviledge required"
        })
    }

    // If the user is an admin, allow the request
    next();
}

module.exports = adminMiddleware